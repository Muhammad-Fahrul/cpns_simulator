'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';

async function requireSuperuser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (error || profile?.role !== 'superuser') {
    redirect('/');
  }

  return { supabase, user };
}

type SubmittedAnswer = {
  questionId: string;
  selectedAnswer: 'A' | 'B' | 'C' | 'D' | 'E' | null;
};

export async function logout() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw new Error(`Logout failed: ${error.message}`);
  }

  redirect('/login');
}

export async function submitAttempt(input: {
  categoryCode: string;
  answers: SubmittedAnswer[];
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id, code')
    .eq('code', input.categoryCode)
    .single();

  if (categoryError || !category) {
    throw new Error('Kategori latihan tidak ditemukan.');
  }

  const questionIds = input.answers.map((answer) => answer.questionId);
  if (questionIds.length === 0) {
    throw new Error('Tidak ada soal untuk disubmit.');
  }

  const { data: questions, error: questionsError } = await supabase
    .from('questions')
    .select('id, kunci_jawaban')
    .eq('category_id', category.id)
    .in('id', questionIds);

  if (questionsError) {
    throw new Error(`Gagal memuat kunci jawaban: ${questionsError.message}`);
  }

  if (!questions || questions.length !== questionIds.length) {
    throw new Error('Data soal yang dikirim tidak valid.');
  }

  const questionKeys = new Map(
    questions.map((question) => [question.id, question.kunci_jawaban]),
  );
  const correctAnswers = input.answers.reduce(
    (total, answer) =>
      total + (questionKeys.get(answer.questionId) === answer.selectedAnswer ? 1 : 0),
    0,
  );
  const score = Math.round((correctAnswers / questions.length) * 100 * 100) / 100;

  const { data: attempt, error: attemptError } = await supabase
    .from('attempts')
    .insert({
      user_id: user.id,
      category_id: category.id,
      total_questions: questions.length,
      correct_answers: correctAnswers,
      score,
      completed_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (attemptError || !attempt) {
    throw new Error(`Gagal menyimpan attempt: ${attemptError?.message ?? 'unknown error'}`);
  }

  const { error: answersError } = await supabase.from('attempt_answers').insert(
    input.answers.map((answer) => ({
      attempt_id: attempt.id,
      question_id: answer.questionId,
      selected_answer: answer.selectedAnswer,
      is_correct: questionKeys.get(answer.questionId) === answer.selectedAnswer,
    })),
  );

  if (answersError) {
    throw new Error(`Gagal menyimpan jawaban: ${answersError.message}`);
  }

  redirect(`/result/${attempt.id}`);
}

export async function approveContributorApplication(formData: FormData) {
  const { supabase, user } = await requireSuperuser();
  const applicationId = String(formData.get('applicationId') ?? '');

  if (!applicationId) {
    throw new Error('Application ID wajib diisi.');
  }

  const { data: application, error: applicationError } = await supabase
    .from('contributor_applications')
    .select('user_id')
    .eq('id', applicationId)
    .eq('status', 'pending')
    .single();

  if (applicationError || !application) {
    throw new Error('Application pending tidak ditemukan.');
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('contributor_applications')
    .update({ status: 'approved', reviewed_at: now, reviewed_by: user.id })
    .eq('id', applicationId);

  if (error) {
    throw new Error(`Gagal menyetujui application: ${error.message}`);
  }

  const { error: notificationError } = await supabase.from('notifications').insert({
    user_id: application.user_id,
    type: 'contributor_approved',
    message: 'Pengajuan contributor Anda telah disetujui.',
    related_id: applicationId,
  });

  if (notificationError) {
    throw new Error(`Gagal membuat notifikasi: ${notificationError.message}`);
  }

  revalidatePath('/admin');
}

export async function rejectContributorApplication(formData: FormData) {
  const { supabase, user } = await requireSuperuser();
  const applicationId = String(formData.get('applicationId') ?? '');
  const rejectionReason = String(formData.get('rejectionReason') ?? '').trim();

  if (!applicationId || !rejectionReason) {
    throw new Error('Alasan penolakan wajib diisi.');
  }

  const { data: application, error: applicationError } = await supabase
    .from('contributor_applications')
    .select('user_id')
    .eq('id', applicationId)
    .eq('status', 'pending')
    .single();

  if (applicationError || !application) {
    throw new Error('Application pending tidak ditemukan.');
  }

  const { error } = await supabase
    .from('contributor_applications')
    .update({
      status: 'rejected',
      rejection_reason: rejectionReason,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .eq('id', applicationId);

  if (error) {
    throw new Error(`Gagal menolak application: ${error.message}`);
  }

  const { error: notificationError } = await supabase.from('notifications').insert({
    user_id: application.user_id,
    type: 'contributor_rejected',
    message: `Pengajuan contributor ditolak: ${rejectionReason}`,
    related_id: applicationId,
  });

  if (notificationError) {
    throw new Error(`Gagal membuat notifikasi: ${notificationError.message}`);
  }

  revalidatePath('/admin');
}

export async function approveQuestion(formData: FormData) {
  const { supabase, user } = await requireSuperuser();
  const questionId = String(formData.get('questionId') ?? '');

  if (!questionId) {
    throw new Error('Question ID wajib diisi.');
  }

  const { data: question, error: questionError } = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('id', questionId)
    .eq('status', 'pending_review')
    .single();

  if (questionError || !question) {
    throw new Error('Soal pending review tidak ditemukan.');
  }

  const { error } = await supabase
    .from('questions')
    .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user.id })
    .eq('id', questionId);

  if (error) {
    throw new Error(`Gagal menyetujui soal: ${error.message}`);
  }

  if (question.contributor_id) {
    const { error: notificationError } = await supabase.from('notifications').insert({
      user_id: question.contributor_id,
      type: 'question_approved',
      message: 'Soal Anda telah disetujui.',
      related_id: questionId,
    });

    if (notificationError) {
      throw new Error(`Gagal membuat notifikasi: ${notificationError.message}`);
    }
  }

  revalidatePath('/admin');
}

export async function rejectQuestion(formData: FormData) {
  const { supabase, user } = await requireSuperuser();
  const questionId = String(formData.get('questionId') ?? '');
  const rejectionReason = String(formData.get('rejectionReason') ?? '').trim();

  if (!questionId || !rejectionReason) {
    throw new Error('Alasan penolakan wajib diisi.');
  }

  const { data: question, error: questionError } = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('id', questionId)
    .eq('status', 'pending_review')
    .single();

  if (questionError || !question) {
    throw new Error('Soal pending review tidak ditemukan.');
  }

  const { error } = await supabase
    .from('questions')
    .update({
      status: 'rejected',
      rejection_reason: rejectionReason,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
    })
    .eq('id', questionId);

  if (error) {
    throw new Error(`Gagal menolak soal: ${error.message}`);
  }

  if (question.contributor_id) {
    const { error: notificationError } = await supabase.from('notifications').insert({
      user_id: question.contributor_id,
      type: 'question_rejected',
      message: `Soal Anda ditolak: ${rejectionReason}`,
      related_id: questionId,
    });

    if (notificationError) {
      throw new Error(`Gagal membuat notifikasi: ${notificationError.message}`);
    }
  }

  revalidatePath('/admin');
}

export async function applyAsContributor(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const namaLengkap = String(formData.get('nama_lengkap') ?? '').trim();
  const categories = formData.getAll('kategori_diminati').map(String);
  const sumberTahuApp = String(formData.get('sumber_tahu_app') ?? '');
  const alasan = String(formData.get('alasan') ?? '').trim();
  const validCategories = ['TWK', 'TIU', 'TKP'];
  const validSources = ['teman', 'media_sosial', 'komunitas', 'lainnya'];

  if (
    !namaLengkap ||
    !categories.length ||
    categories.some((category) => !validCategories.includes(category)) ||
    !validSources.includes(sumberTahuApp) ||
    !alasan
  ) {
    throw new Error('Semua field wajib diisi dengan nilai yang valid.');
  }

  const { data: pendingApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'pending')
    .maybeSingle();

  if (pendingApplication) {
    throw new Error('Anda masih memiliki pengajuan contributor yang sedang diproses.');
  }

  const { error } = await supabase.from('contributor_applications').insert({
    user_id: user.id,
    nama_lengkap: namaLengkap,
    kategori_diminati: categories,
    sumber_tahu_app: sumberTahuApp,
    alasan,
  });

  if (error) {
    throw new Error(`Gagal mengirim pengajuan: ${error.message}`);
  }

  revalidatePath('/contributor/apply');
  redirect('/contributor/apply?submitted=1');
}

export async function submitContributorQuestion(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const values = {
    category_id: String(formData.get('category_id') ?? ''),
    question: String(formData.get('question') ?? '').trim(),
    option_a: String(formData.get('option_a') ?? '').trim(),
    option_b: String(formData.get('option_b') ?? '').trim(),
    option_c: String(formData.get('option_c') ?? '').trim(),
    option_d: String(formData.get('option_d') ?? '').trim(),
    option_e: String(formData.get('option_e') ?? '').trim(),
    kunci_jawaban: String(formData.get('kunci_jawaban') ?? ''),
    explanation: String(formData.get('explanation') ?? '').trim() || null,
  };

  if (
    !values.category_id ||
    !values.question ||
    !values.option_a ||
    !values.option_b ||
    !values.option_c ||
    !values.option_d ||
    !values.option_e ||
    !['A', 'B', 'C', 'D', 'E'].includes(values.kunci_jawaban)
  ) {
    throw new Error('Semua field soal wajib diisi dengan nilai yang valid.');
  }

  const { data: approvedApplication } = await supabase
    .from('contributor_applications')
    .select('id')
    .eq('user_id', user.id)
    .eq('status', 'approved')
    .maybeSingle();

  if (!approvedApplication) {
    redirect('/contributor/apply');
  }

  const { error } = await supabase.from('questions').insert({
    ...values,
    contributor_id: user.id,
    status: 'pending_review',
    submitted_at: new Date().toISOString(),
  });

  if (error) {
    throw new Error(`Gagal mengirim soal: ${error.message}`);
  }

  redirect('/contributor/questions/new?submitted=1');
}
