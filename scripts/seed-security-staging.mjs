#!/usr/bin/env node
/**
 * Seed idempoten untuk database STAGING uji keamanan (issue #53).
 *
 * Membuat (atau memakai ulang bila sudah ada):
 *   - 3 akun uji: user biasa, owner soal, superuser
 *     (security-tester-user / -owner / -superuser @invalid.test)
 *   - 1 soal PUBLIK (approved, contributor null) + 2 opsi + pembahasan
 *   - 1 soal PRIVAT (approved, milik owner-tester) + 2 opsi
 *   - 1 attempt milik user-tester atas soal publik
 *
 * Semua baris data uji ditandai prefix 'SECURITY-TEST' agar mudah dikenali
 * dan dibersihkan. Aman dijalankan ulang: artefak lama dihapus dulu.
 *
 * Env yang dibutuhkan:
 *   STAGING_URL, STAGING_SERVICE_KEY, SECURITY_TEST_PASSWORD
 *
 * Output: e2e/security-seed.json (di-gitignore) berisi ID-ID stabil
 * yang dibaca oleh e2e/security-api.spec.ts dan scripts/run-security-tests.mjs.
 *
 * JANGAN jalankan terhadap database production.
 */
import { writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import { createClient } from '@supabase/supabase-js';

// supabase-js butuh WebSocket global; Node 20 belum menyediakannya
// (baru bawaan di Node 22+), jadi sediakan via paket ws.
globalThis.WebSocket ??= WebSocket;

const MARK = 'SECURITY-TEST';

const { STAGING_URL, STAGING_SERVICE_KEY, SECURITY_TEST_PASSWORD } = process.env;
if (!STAGING_URL || !STAGING_SERVICE_KEY || !SECURITY_TEST_PASSWORD) {
  console.error(
    'Butuh env: STAGING_URL, STAGING_SERVICE_KEY, SECURITY_TEST_PASSWORD.\n' +
      'Lihat README bagian "Uji keamanan otomatis".',
  );
  process.exit(2);
}

const admin = createClient(STAGING_URL, STAGING_SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const TESTERS = [
  { email: 'security-tester-user@invalid.test', role: 'user' },
  { email: 'security-tester-owner@invalid.test', role: 'user' },
  { email: 'security-tester-superuser@invalid.test', role: 'superuser' },
];

async function ensureUser(email) {
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password: SECURITY_TEST_PASSWORD,
    email_confirm: true,
    user_metadata: { nama: `${MARK} ${email}` },
  });
  if (!error) return created.user;

  if (!String(error.message).toLowerCase().includes('already')) throw error;
  const { data: listed, error: listError } = await admin.auth.admin.listUsers();
  if (listError) throw listError;
  const found = listed.users.find((u) => u.email === email);
  if (!found) throw new Error(`Akun uji ${email} tidak ditemukan setelah create gagal.`);
  // Samakan password agar spec selalu bisa login.
  const { error: updateError } = await admin.auth.admin.updateUserById(found.id, {
    password: SECURITY_TEST_PASSWORD,
  });
  if (updateError) throw updateError;
  return found;
}

async function main() {
  const users = {};
  for (const t of TESTERS) {
    const user = await ensureUser(t.email);
    users[t.email] = user;
    const { error: roleError } = await admin
      .from('profiles')
      .update({ role: t.role })
      .eq('id', user.id);
    if (roleError) throw roleError;
    console.log(`ok: ${t.email} -> ${t.role}`);
  }
  const plainUser = users['security-tester-user@invalid.test'];
  const owner = users['security-tester-owner@invalid.test'];

  const { data: category, error: categoryError } = await admin
    .from('categories')
    .select('id, code')
    .eq('code', 'TWK')
    .single();
  if (categoryError || !category) throw categoryError ?? new Error('Kategori TWK tidak ada.');
  console.log(`ok: kategori TWK ${category.id}`);

  // Bersihkan artefak uji sebelumnya. Urutan penting: attempt dulu
  // (cascade menghapus attempt_answers yang mereferensi soal uji),
  // baru soal — sebaliknya FK attempt_answers_question_id_fkey menolak.
  const { error: wipeAttemptsError } = await admin
    .from('attempts')
    .delete()
    .eq('user_id', plainUser.id);
  if (wipeAttemptsError) throw wipeAttemptsError;
  const { error: wipeQuestionsError } = await admin
    .from('questions')
    .delete()
    .like('pertanyaan', `${MARK}%`);
  if (wipeQuestionsError) throw wipeQuestionsError;

  async function insertQuestion({ contributorId, soal, status = 'approved' }) {
    const { data: question, error: questionError } = await admin
      .from('questions')
      .insert({
        category_id: category.id,
        subcategory: 'umum',
        pertanyaan: `${MARK} ${soal}`,
        pembahasan: `${MARK} pembahasan ${soal}`,
        contributor_id: contributorId,
        status,
        submitted_at: status === 'approved' ? new Date().toISOString() : null,
      })
      .select('id')
      .single();
    if (questionError || !question) throw questionError ?? new Error('Insert soal gagal.');

    const options = [
      { label: 'A', teks: `${MARK} opsi benar`, is_kunci_jawaban: true },
      { label: 'B', teks: `${MARK} opsi salah`, is_kunci_jawaban: false },
    ];
    for (const [index, option] of options.entries()) {
      const { error: optionError } = await admin.from('question_options').insert({
        question_id: question.id,
        label: option.label,
        urutan: index + 1,
        teks: option.teks,
        is_kunci_jawaban: option.is_kunci_jawaban,
      });
      if (optionError) throw optionError;
    }
    return question.id;
  }

  const publicQuestionId = await insertQuestion({ contributorId: null, soal: 'soal publik' });
  const privateQuestionId = await insertQuestion({
    contributorId: owner.id,
    soal: 'soal privat owner',
  });
  // Soal draft milik owner-tester untuk uji guard tabel anak (#55):
  // opsi soal draft BOLEH diubah owner, opsi soal approved TIDAK.
  const draftQuestionId = await insertQuestion({
    contributorId: owner.id,
    soal: 'soal draft owner',
    status: 'draft',
  });
  console.log(`ok: soal publik ${publicQuestionId}, soal privat ${privateQuestionId}, soal draft ${draftQuestionId}`);

  const { data: correctOption, error: correctOptionError } = await admin
    .from('question_options')
    .select('id')
    .eq('question_id', publicQuestionId)
    .eq('is_kunci_jawaban', true)
    .single();
  if (correctOptionError || !correctOption) throw correctOptionError;

  const { data: attempt, error: attemptError } = await admin
    .from('attempts')
    .insert({
      user_id: plainUser.id,
      category_id: category.id,
      total_questions: 1,
      correct_answers: 1,
      score: 100,
      completed_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (attemptError || !attempt) throw attemptError ?? new Error('Insert attempt gagal.');

  const { error: answerError } = await admin.from('attempt_answers').insert({
    attempt_id: attempt.id,
    question_id: publicQuestionId,
    selected_option_id: correctOption.id,
    is_correct: true,
    skor_diperoleh: 5,
  });
  if (answerError) throw answerError;
  console.log(`ok: attempt ${attempt.id} milik user-tester`);

  const seed = {
    categoryId: category.id,
    userId: plainUser.id,
    ownerId: owner.id,
    superuserId: users['security-tester-superuser@invalid.test'].id,
    publicQuestionId,
    privateQuestionId,
    draftQuestionId,
    attemptId: attempt.id,
  };
  writeFileSync('e2e/security-seed.json', `${JSON.stringify(seed, null, 2)}\n`);
  console.log('ok: e2e/security-seed.json ditulis');
}

main().catch((error) => {
  console.error(`SEED GAGAL: ${error.message}`);
  process.exit(1);
});
