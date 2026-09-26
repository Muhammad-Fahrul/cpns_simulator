/**
 * Regresi keamanan otomatis (issue #53): PoC HTTP celah #49 dan #50.
 *
 * Mode `request` SAJA — tidak memakai browser, jadi tidak butuh library OS
 * Playwright. Menembak project STAGING (bukan production).
 *
 * Prasyarat: node scripts/seed-security-staging.mjs sudah dijalankan
 * (menghasilkan e2e/security-seed.json), dan env tersedia:
 *   STAGING_URL, STAGING_ANON_KEY, SECURITY_TEST_PASSWORD
 *
 * Lokal tanpa env  -> seluruh file di-skip (test:e2e tetap hijau).
 * CI tanpa env     -> gagal eksplisit (jangan hijau palsu).
 */
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';

const STAGING_URL = process.env.STAGING_URL;
const STAGING_ANON_KEY = process.env.STAGING_ANON_KEY;
const TEST_PASSWORD = process.env.SECURITY_TEST_PASSWORD;

test.describe('security API regression (#49, #50)', () => {
  // Tanpa env staging seluruh file di-skip — termasuk di job `validate`
  // yang memang tidak punya secret staging. Kehadiran secret ditegakkan
  // oleh langkah khusus di job `security` (.github/workflows/pr.yml),
  // bukan di sini, supaya test:e2e biasa tidak pernah merah karenanya.
  test.skip(
    !STAGING_URL || !STAGING_ANON_KEY || !TEST_PASSWORD,
    'STAGING_URL/STAGING_ANON_KEY/SECURITY_TEST_PASSWORD tidak diset — skip uji keamanan.',
  );

  let seed: {
    userId: string;
    ownerId: string;
    publicQuestionId: string;
    privateQuestionId: string;
    draftQuestionId: string;
    attemptId: string;
    categoryId: string;
  };
  let userJwt = '';
  let ownerJwt = '';

  test.beforeAll(async ({ request }) => {
    seed = JSON.parse(readFileSync('e2e/security-seed.json', 'utf8'));

    async function login(email: string): Promise<string> {
      const response = await request.post(`${STAGING_URL}/auth/v1/token?grant_type=password`, {
        headers: { apikey: STAGING_ANON_KEY as string, 'Content-Type': 'application/json' },
        data: { email, password: TEST_PASSWORD },
      });
      expect(response.ok()).toBe(true);
      const body = await response.json();
      return body.access_token as string;
    }

    userJwt = await login('security-tester-user@invalid.test');
    ownerJwt = await login('security-tester-owner@invalid.test');
  });

  function authed(jwt: string) {
    return {
      apikey: STAGING_ANON_KEY as string,
      Authorization: `Bearer ${jwt}`,
    };
  }

  test('#49: PATCH role sebagai user biasa ditolak dan role tidak berubah', async ({
    request,
  }) => {
    const patched = await request.patch(
      `${STAGING_URL}/rest/v1/profiles?id=eq.${seed.userId}`,
      { headers: authed(userJwt), data: { role: 'superuser' } },
    );
    expect(patched.ok()).toBe(false);

    const profile = await request.get(
      `${STAGING_URL}/rest/v1/profiles?id=eq.${seed.userId}&select=role`,
      { headers: authed(userJwt) },
    );
    expect(profile.ok()).toBe(true);
    const rows = await profile.json();
    expect(rows[0]?.role).toBe('user');
  });

  test('#49: PATCH nama milik sendiri tetap diizinkan (kontrol positif)', async ({
    request,
  }) => {
    const response = await request.patch(
      `${STAGING_URL}/rest/v1/profiles?id=eq.${seed.userId}`,
      { headers: authed(userJwt), data: { nama: 'SECURITY-TEST user' } },
    );
    expect(response.ok()).toBe(true);
  });

  test('#50: SELECT is_kunci_jawaban langsung ditolak', async ({ request }) => {
    const response = await request.get(
      `${STAGING_URL}/rest/v1/question_options?select=question_id,label,is_kunci_jawaban,skor&limit=5`,
      { headers: authed(userJwt) },
    );
    expect(response.ok()).toBe(false);
  });

  test('#50: SELECT pembahasan langsung ditolak', async ({ request }) => {
    const response = await request.get(
      `${STAGING_URL}/rest/v1/questions?select=id,pertanyaan,pembahasan&limit=5`,
      { headers: authed(userJwt) },
    );
    expect(response.ok()).toBe(false);
  });

  test('#50: SELECT kolom aman tetap jalan (kontrol positif)', async ({ request }) => {
    const response = await request.get(
      `${STAGING_URL}/rest/v1/question_options?select=id,label,teks&limit=5`,
      { headers: authed(userJwt) },
    );
    expect(response.ok()).toBe(true);
    const rows = await response.json();
    expect(Array.isArray(rows)).toBe(true);
    for (const row of rows) {
      expect('is_kunci_jawaban' in row).toBe(false);
    }
  });

  test('#50: RPC get_review_queue sebagai user biasa -> forbidden', async ({ request }) => {
    const response = await request.post(`${STAGING_URL}/rest/v1/rpc/get_review_queue`, {
      headers: authed(userJwt),
      data: {},
    });
    expect(response.ok()).toBe(false);
    expect(JSON.stringify(await response.json())).toContain('superuser');
  });

  test('#59: POST attempts skor palsu langsung ditolak', async ({ request }) => {
    const forged = await request.post(`${STAGING_URL}/rest/v1/attempts`, {
      headers: { ...authed(userJwt), Prefer: 'return=representation' },
      data: {
        user_id: seed.userId,
        category_id: seed.categoryId,
        total_questions: 10,
        correct_answers: 10,
        score: 100,
        completed_at: new Date().toISOString(),
      },
    });
    expect(forged.ok()).toBe(false);
  });

  test('#59: PATCH skor attempt sendiri ditolak', async ({ request }) => {
    const response = await request.patch(
      `${STAGING_URL}/rest/v1/attempts?id=eq.${seed.attemptId}`,
      { headers: authed(userJwt), data: { score: 100, correct_answers: 99 } },
    );
    expect(response.ok()).toBe(false);
  });

  test('#50: RPC get_attempt_review: pemilik boleh, orang asing ditolak', async ({
    request,
  }) => {
    const asOwner = await request.post(`${STAGING_URL}/rest/v1/rpc/get_attempt_review`, {
      headers: authed(userJwt),
      data: { p_attempt_id: seed.attemptId },
    });
    expect(asOwner.ok()).toBe(true);
    const review = await asOwner.json();
    expect(review.questions[0].question_options[0]).toHaveProperty('is_kunci_jawaban');
    expect(review.questions[0]).toHaveProperty('pembahasan');

    const asStranger = await request.post(`${STAGING_URL}/rest/v1/rpc/get_attempt_review`, {
      headers: authed(ownerJwt),
      data: { p_attempt_id: seed.attemptId },
    });
    expect(asStranger.ok()).toBe(false);
  });

  async function firstOptionId(
    request: APIRequestContext,
    jwt: string,
    questionId: string,
  ): Promise<string> {
    const response = await request.get(
      `${STAGING_URL}/rest/v1/question_options?question_id=eq.${questionId}&select=id&order=urutan&limit=1`,
      { headers: authed(jwt) },
    );
    expect(response.ok()).toBe(true);
    const rows = await response.json();
    expect(rows.length).toBeGreaterThan(0);
    return rows[0].id;
  }

  test('#55: PATCH opsi soal approved milik owner ditolak guard', async ({ request }) => {
    const optionId = await firstOptionId(request, ownerJwt, seed.privateQuestionId);

    const patchTeks = await request.patch(
      `${STAGING_URL}/rest/v1/question_options?id=eq.${optionId}`,
      { headers: authed(ownerJwt), data: { teks: 'SECURITY-TEST ubahan licik' } },
    );
    expect(patchTeks.ok()).toBe(false);

    const patchKunci = await request.patch(
      `${STAGING_URL}/rest/v1/question_options?id=eq.${optionId}`,
      { headers: authed(ownerJwt), data: { is_kunci_jawaban: true } },
    );
    expect(patchKunci.ok()).toBe(false);
  });

  test('#55: PATCH opsi soal draft milik owner tetap diizinkan', async ({ request }) => {
    const optionId = await firstOptionId(request, ownerJwt, seed.draftQuestionId);

    const response = await request.patch(
      `${STAGING_URL}/rest/v1/question_options?id=eq.${optionId}`,
      { headers: authed(ownerJwt), data: { teks: 'SECURITY-TEST opsi draft' } },
    );
    expect(response.ok()).toBe(true);
  });

  test('#57: RPC submit_attempt valid via REST mengembalikan id attempt', async ({
    request,
  }) => {
    const category = await request.get(
      `${STAGING_URL}/rest/v1/categories?id=eq.${seed.categoryId}&select=code`,
      { headers: authed(userJwt) },
    );
    expect(category.ok()).toBe(true);
    const code = (await category.json())[0]?.code as string;
    expect(code).toBeTruthy();

    const optionId = await firstOptionId(request, userJwt, seed.publicQuestionId);

    const response = await request.post(`${STAGING_URL}/rest/v1/rpc/submit_attempt`, {
      headers: authed(userJwt),
      data: {
        p_category_code: code,
        p_owner_id: null,
        p_answers: [{ questionId: seed.publicQuestionId, selectedOptionId: optionId }],
      },
    });
    expect(response.ok()).toBe(true);
    const attemptId = await response.json();
    expect(attemptId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  test('#57: RPC submit_attempt soal privat sebagai orang asing ditolak', async ({
    request,
  }) => {
    const category = await request.get(
      `${STAGING_URL}/rest/v1/categories?id=eq.${seed.categoryId}&select=code`,
      { headers: authed(userJwt) },
    );
    const code = (await category.json())[0]?.code as string;

    const response = await request.post(`${STAGING_URL}/rest/v1/rpc/submit_attempt`, {
      headers: authed(userJwt),
      data: {
        p_category_code: code,
        p_owner_id: seed.ownerId,
        p_answers: [{ questionId: seed.privateQuestionId, selectedOptionId: null }],
      },
    });
    expect(response.ok()).toBe(false);
  });

  test('#85: RPC get_question_detail: pemilik boleh, orang asing ditolak', async ({
    request,
  }) => {
    const asOwner = await request.post(`${STAGING_URL}/rest/v1/rpc/get_question_detail`, {
      headers: authed(ownerJwt),
      data: { p_question_id: seed.draftQuestionId },
    });
    expect(asOwner.ok()).toBe(true);
    const detail = await asOwner.json();
    expect(detail).toHaveProperty('pembahasan');
    expect(Array.isArray(detail.options)).toBe(true);

    const asStranger = await request.post(`${STAGING_URL}/rest/v1/rpc/get_question_detail`, {
      headers: authed(userJwt),
      data: { p_question_id: seed.draftQuestionId },
    });
    expect(asStranger.ok()).toBe(false);
  });
});
