'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

import { createClient } from '@/lib/supabase/server';
import { isSuperuser } from '@/lib/auth/roles';
import { questionSubmissionSchema, optionLabels, type QuestionSubmission } from '@/lib/contributor/question-schema';
import {
  FIGURAL_FILE_SLOTS,
  type FiguralFileSlot,
} from '@/lib/contributor/figural-bulk';
import {
  figuralExtension,
  isFiguralQuestion,
  validateFiguralImage,
} from '@/lib/contributor/figural';

const MAX_TEXT_LENGTH = 2000;
const MAX_REASON_LENGTH = 500;
const MAX_NAME_LENGTH = 120;
const RATE_LIMIT_WINDOW_MS = 60_000;
const actionRateLimits = new Map<string, number>();

function normalizeText(value: unknown, fieldName: string, maxLength = MAX_TEXT_LENGTH) {
  const text = String(value ?? '').trim();

  if (!text) {
    throw new Error(`${fieldName} wajib diisi.`);
  }

  if (text.length > maxLength) {
    throw new Error(`${fieldName} terlalu panjang.`);
  }

  return text;
}

function assertRateLimit(userId: string, actionName: string) {
  const key = `${actionName}:${userId}`;
  const now = Date.now();
  const lastAttemptAt = actionRateLimits.get(key) ?? 0;

  if (lastAttemptAt && now - lastAttemptAt < RATE_LIMIT_WINDOW_MS) {
    throw new Error('Terlalu sering mencoba. Mohon tunggu beberapa saat sebelum mencoba lagi.');
  }

  actionRateLimits.set(key, now);
}

function validateAnswerPayload(answers: SubmittedAnswer[] | undefined) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new Error('Tidak ada soal untuk disubmit.');
  }

  const seenQuestionIds = new Set<string>();

  answers.forEach((answer, index) => {
    if (!answer || typeof answer !== 'object') {
      throw new Error(`Jawaban soal ke-${index + 1} tidak valid.`);
    }

    const questionId = String(answer.questionId ?? '').trim();
    if (!questionId || questionId.length > 128) {
      throw new Error(`ID soal ke-${index + 1} tidak valid.`);
    }

    if (seenQuestionIds.has(questionId)) {
      throw new Error('Terdapat duplikasi soal dalam payload jawaban.');
    }

    seenQuestionIds.add(questionId);

    const selectedOptionId = answer.selectedOptionId;
    if (selectedOptionId !== null && (!selectedOptionId || selectedOptionId.length > 128)) {
      throw new Error(`Jawaban soal ke-${index + 1} tidak valid.`);
    }
  });

  return answers;
}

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

  if (error || !isSuperuser(profile?.role)) {
    redirect('/');
  }

  return { supabase, user };
}

type SubmittedAnswer = {
  questionId: string;
  selectedOptionId: string | null;
};

type AccessNotificationType =
  | 'question_access_requested'
  | 'question_access_approved'
  | 'question_access_rejected'
  | 'question_access_revoked';

async function createNotification(
  userId: string,
  type:
    | 'contributor_approved'
    | 'contributor_rejected'
    | 'question_approved'
    | 'question_rejected'
    | 'question_needs_reapproval',
  message: string,
  relatedId?: string | null,
) {
  const supabase = await createClient();

  const { error } = await supabase.from('notifications').insert({
    user_id: userId,
    type,
    message,
    related_id: relatedId ?? null,
  });

  if (error) {
    throw new Error(`Gagal membuat notifikasi: ${error.message}`);
  }
}

async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return { supabase, user };
}

async function notifyQuestionAccess(
  supabase: Awaited<ReturnType<typeof createClient>>,
  requestId: string,
  recipientId: string,
  type: AccessNotificationType,
  message: string,
) {
  const { error } = await supabase.rpc('notify_question_access', {
    p_request_id: requestId,
    p_recipient_id: recipientId,
    p_type: type,
    p_message: message,
  });

  if (error) {
    throw new Error(`Gagal membuat notifikasi akses: ${error.message}`);
  }
}

export async function markNotificationAsRead(input: FormData | { notificationId?: string; redirectTo?: string }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const notificationId =
    typeof input === 'string'
      ? input
      : input instanceof FormData
        ? String(input.get('notificationId') ?? '')
        : String(input.notificationId ?? '');

  const redirectTo =
    typeof input === 'object' && !(input instanceof FormData)
      ? String(input.redirectTo ?? '/notifications')
      : String((input as FormData).get('redirectTo') ?? '/notifications');

  if (!notificationId) {
    throw new Error('Notification ID wajib diisi.');
  }

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', user.id);

  if (error) {
    throw new Error(`Gagal menandai notifikasi dibaca: ${error.message}`);
  }

  revalidatePath('/notifications');
  revalidatePath('/');

  if (redirectTo) {
    redirect(redirectTo);
  }
}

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
  clusterOwnerId: string | null;
  answers: SubmittedAnswer[];
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const categoryCode = normalizeText(input?.categoryCode, 'Kategori', 16).toUpperCase();
  const clusterOwnerId = String(input?.clusterOwnerId ?? '').trim();
  const validAnswers = validateAnswerPayload(input?.answers);

  let clusterOwnerUuid: string | null;
  if (clusterOwnerId === 'public') {
    clusterOwnerUuid = null;
  } else if (clusterOwnerId) {
    clusterOwnerUuid = clusterOwnerId;
  } else {
    throw new Error('Cluster soal wajib dipilih.');
  }

  const { data: attemptId, error: submitError } = await supabase.rpc('submit_attempt', {
    // Penilaian + penulisan attempt eksklusif di DB (issue #57): skor
    // dihitung dari kunci di dalam fungsi definer dalam satu transaksi,
    // sehingga jalur tulis langsung via REST tidak bisa memalsukannya.
    // Validasi di atas dipertahankan sebagai pertahanan lapis pertama
    // (pesan error Indonesia yang ramah); RPC memvalidasi ulang mandiri.
    p_category_code: categoryCode,
    p_owner_id: clusterOwnerUuid,
    p_answers: validAnswers,
  });

  if (submitError || !attemptId) {
    throw new Error(`Gagal menyimpan attempt: ${submitError?.message ?? 'unknown error'}`);
  }

  redirect(`/result/${attemptId}`);
}

export async function submitFilteredAttempt(input: {
  categoryCode: string;
  subcategory: string;
  answers: SubmittedAnswer[];
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const categoryCode = normalizeText(input?.categoryCode, 'Kategori', 16).toUpperCase();
  const subcategory = normalizeText(input?.subcategory, 'Subkategori', 100);
  const validAnswers = validateAnswerPayload(input?.answers);

  if (validAnswers.length > 100) {
    throw new Error('Maksimal 100 soal per sesi fokus.');
  }

  const { data: attemptId, error: submitError } = await supabase.rpc('submit_attempt_filtered', {
    p_category_code: categoryCode,
    p_subcategory: subcategory,
    p_answers: validAnswers,
  });

  if (submitError || !attemptId) {
    throw new Error(`Gagal menyimpan attempt: ${submitError?.message ?? 'unknown error'}`);
  }

  redirect(`/result/${attemptId}`);
}

export type QuestionDetail = {
  id: string;
  pertanyaan: string | null;
  subcategory: string | null;
  categoryCode: string | null;
  status: string | null;
  pembahasan: string | null;
  image_url: string | null;
  image_alt_text: string | null;
  options: Array<{
    id: string;
    label: string | null;
    teks: string | null;
    image_url: string | null;
    urutan: number | null;
  }>;
};

export async function getQuestionDetail(questionId: string): Promise<QuestionDetail> {
  // Otorisasi penuh via RLS read-authorized (pemilik/superuser/akses).
  const { supabase } = await requireUser();

  const normalizedId = String(questionId ?? '').trim();
  if (!normalizedId) {
    throw new Error('Question ID wajib diisi.');
  }

  const { data: question, error } = await supabase
    .from('questions')
    .select(
      'id, pertanyaan, subcategory, status, pembahasan, image_url, image_alt_text, contributor_id, categories(code)',
    )
    .eq('id', normalizedId)
    .single();

  if (error || !question) {
    throw new Error('Soal tidak ditemukan atau bukan milik Anda.');
  }

  const categories = question.categories as { code?: string | null } | Array<{ code?: string | null }> | null;
  const categoryCode = Array.isArray(categories) ? categories[0]?.code ?? null : categories?.code ?? null;

  const { data: options, error: optionsError } = await supabase
    .from('question_options')
    .select('id, label, teks, image_url, urutan')
    .eq('question_id', normalizedId)
    .order('urutan');

  if (optionsError) {
    throw new Error(`Gagal memuat pilihan soal: ${optionsError.message}`);
  }

  return {
    id: question.id,
    pertanyaan: question.pertanyaan,
    subcategory: question.subcategory,
    categoryCode,
    status: question.status,
    pembahasan: question.pembahasan,
    image_url: question.image_url,
    image_alt_text: question.image_alt_text,
    options: (options ?? []).map((option) => ({
      id: option.id,
      label: option.label,
      teks: option.teks,
      image_url: option.image_url,
      urutan: option.urutan,
    })),
  };
}

export async function requestQuestionAccess(formData: FormData) {
  const { supabase, user } = await requireUser();
  const ownerId = String(formData.get('ownerId') ?? '').trim();
  const categoryId = String(formData.get('categoryId') ?? '').trim();

  if (!ownerId || !categoryId || ownerId === 'public' || ownerId === user.id) {
    throw new Error('Cluster soal tidak valid.');
  }

  const { data: cluster, error: clusterError } = await supabase
    .from('question_clusters')
    .select('owner_id, category_id, owner_name, category_code')
    .eq('owner_id', ownerId)
    .eq('category_id', categoryId)
    .maybeSingle();

  if (clusterError || !cluster) {
    throw new Error('Cluster soal tidak ditemukan.');
  }

  const { data: existing, error: existingError } = await supabase
    .from('question_access_requests')
    .select('id, status')
    .eq('owner_id', ownerId)
    .eq('requester_id', user.id)
    .eq('category_id', categoryId)
    .maybeSingle();

  if (existingError) {
    throw new Error(`Gagal memuat status akses: ${existingError.message}`);
  }

  if (existing?.status === 'approved') {
    revalidatePath('/');
    return;
  }

  let requestId = existing?.id;
  if (existing) {
    const { error } = await supabase
      .from('question_access_requests')
      .update({
        status: 'pending',
        requested_at: new Date().toISOString(),
        decided_at: null,
        decided_by: null,
      })
      .eq('id', existing.id)
      .eq('requester_id', user.id);
    if (error) {
      throw new Error(`Gagal mengajukan akses: ${error.message}`);
    }
  } else {
    const { data: inserted, error } = await supabase
      .from('question_access_requests')
      .insert({
        owner_id: ownerId,
        requester_id: user.id,
        category_id: categoryId,
      })
      .select('id')
      .single();
    if (error || !inserted) {
      throw new Error(`Gagal mengajukan akses: ${error?.message ?? 'unknown error'}`);
    }
    requestId = inserted.id;
  }

  await notifyQuestionAccess(
    supabase,
    requestId!,
    ownerId,
    'question_access_requested',
    `Pengguna meminta akses ke cluster soal ${cluster.category_code} Anda.`,
  );

  revalidatePath('/');
  revalidatePath('/contributor/access');
  revalidatePath('/clusters');
}

async function updateQuestionAccess(
  formData: FormData,
  status: 'approved' | 'rejected' | 'revoked',
) {
  const { supabase, user } = await requireUser();
  const requestId = String(formData.get('requestId') ?? '').trim();

  if (!requestId) {
    throw new Error('Request ID wajib diisi.');
  }

  const { data: request, error: requestError } = await supabase
    .from('question_access_requests')
    .select('id, owner_id, requester_id, category_id, status')
    .eq('id', requestId)
    .eq('owner_id', user.id)
    .single();

  if (requestError || !request) {
    throw new Error('Permintaan akses tidak ditemukan.');
  }

  if (status !== 'revoked' && request.status !== 'pending') {
    throw new Error('Permintaan akses sudah diproses.');
  }

  const { error } = await supabase
    .from('question_access_requests')
    .update({
      status,
      decided_at: new Date().toISOString(),
      decided_by: user.id,
    })
    .eq('id', requestId)
    .eq('owner_id', user.id);

  if (error) {
    throw new Error(`Gagal memperbarui akses: ${error.message}`);
  }

  const messages = {
    approved: 'Permintaan akses Anda telah disetujui.',
    rejected: 'Permintaan akses Anda ditolak oleh pemilik cluster.',
    revoked: 'Akses Anda ke cluster soal telah dicabut oleh pemilik cluster.',
  } as const;
  const types = {
    approved: 'question_access_approved',
    rejected: 'question_access_rejected',
    revoked: 'question_access_revoked',
  } as const;

  await notifyQuestionAccess(
    supabase,
    requestId,
    request.requester_id,
    types[status],
    messages[status],
  );

  revalidatePath('/');
  revalidatePath('/contributor/access');
  revalidatePath('/clusters');
  revalidatePath('/quiz/[category]', 'page');
}

export async function approveQuestionAccess(formData: FormData) {
  return updateQuestionAccess(formData, 'approved');
}

export async function rejectQuestionAccess(formData: FormData) {
  return updateQuestionAccess(formData, 'rejected');
}

export async function revokeQuestionAccess(formData: FormData) {
  return updateQuestionAccess(formData, 'revoked');
}

// Result type for the admin approve/reject actions. Errors are returned (not
// thrown) so the client forms can display them inline via useActionState.
export type AdminActionResult = { ok: true } | { ok: false; error: string };

function actionOk(): AdminActionResult {
  return { ok: true };
}

function actionFail(error: unknown, fallback: string): AdminActionResult {
  return { ok: false, error: error instanceof Error ? error.message : fallback };
}

export async function approveContributorApplication(
  formData: FormData,
): Promise<AdminActionResult> {
  const { supabase, user } = await requireSuperuser();
  const applicationId = String(formData.get('applicationId') ?? '');

  if (!applicationId) {
    return { ok: false, error: 'Application ID wajib diisi.' };
  }

  const { data: application, error: applicationError } = await supabase
    .from('contributor_applications')
    .select('user_id')
    .eq('id', applicationId)
    .eq('status', 'pending')
    .single();

  if (applicationError || !application) {
    return { ok: false, error: 'Application pending tidak ditemukan.' };
  }

  const now = new Date().toISOString();
  const { error } = await supabase
    .from('contributor_applications')
    .update({ status: 'approved', reviewed_at: now, reviewed_by: user.id })
    .eq('id', applicationId);

  if (error) {
    return { ok: false, error: `Gagal menyetujui application: ${error.message}` };
  }

  await createNotification(
    application.user_id,
    'contributor_approved',
    'Pengajuan contributor Anda telah disetujui.',
    applicationId,
  );

  revalidatePath('/admin');
  revalidatePath('/admin/review', 'page');
  return actionOk();
}

export async function rejectContributorApplication(
  formData: FormData,
): Promise<AdminActionResult> {
  const { supabase, user } = await requireSuperuser();
  const applicationId = String(formData.get('applicationId') ?? '');
  let rejectionReason: string;
  try {
    rejectionReason = normalizeText(formData.get('rejectionReason'), 'Alasan penolakan', MAX_REASON_LENGTH);
  } catch (error) {
    return actionFail(error, 'Alasan penolakan tidak valid.');
  }

  if (!applicationId) {
    return { ok: false, error: 'Application ID wajib diisi.' };
  }

  const { data: application, error: applicationError } = await supabase
    .from('contributor_applications')
    .select('user_id')
    .eq('id', applicationId)
    .eq('status', 'pending')
    .single();

  if (applicationError || !application) {
    return { ok: false, error: 'Application pending tidak ditemukan.' };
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
    return { ok: false, error: `Gagal menolak application: ${error.message}` };
  }

  await createNotification(
    application.user_id,
    'contributor_rejected',
    `Pengajuan contributor ditolak: ${rejectionReason}`,
    applicationId,
  );

  revalidatePath('/admin');
  revalidatePath('/admin/review', 'page');
  return actionOk();
}

export async function approveQuestion(formData: FormData): Promise<AdminActionResult> {
  const { supabase, user } = await requireSuperuser();
  const questionId = String(formData.get('questionId') ?? '');

  if (!questionId) {
    return { ok: false, error: 'Question ID wajib diisi.' };
  }

  const { data: question, error: questionError } = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('id', questionId)
    .eq('status', 'pending_review')
    .single();

  if (questionError || !question) {
    return { ok: false, error: 'Soal pending review tidak ditemukan.' };
  }

  const { error } = await supabase
    .from('questions')
    .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: user.id })
    .eq('id', questionId);

  if (error) {
    return { ok: false, error: `Gagal menyetujui soal: ${error.message}` };
  }

  if (question.contributor_id) {
    await createNotification(
      question.contributor_id,
      'question_approved',
      'Soal Anda telah disetujui.',
      questionId,
    );
  }

  revalidatePath('/admin');
  revalidatePath('/admin/review', 'page');
  revalidatePath('/admin/kontributor', 'page');
  if (question.contributor_id) {
    revalidatePath(`/admin/review/${question.contributor_id}`, 'page');
  }
  return actionOk();
}

export async function rejectQuestion(formData: FormData): Promise<AdminActionResult> {
  const { supabase, user } = await requireSuperuser();
  const questionId = String(formData.get('questionId') ?? '');
  let rejectionReason: string;
  try {
    rejectionReason = normalizeText(formData.get('rejectionReason'), 'Alasan penolakan', MAX_REASON_LENGTH);
  } catch (error) {
    return actionFail(error, 'Alasan penolakan tidak valid.');
  }

  if (!questionId) {
    return { ok: false, error: 'Question ID wajib diisi.' };
  }

  const { data: question, error: questionError } = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('id', questionId)
    .eq('status', 'pending_review')
    .single();

  if (questionError || !question) {
    return { ok: false, error: 'Soal pending review tidak ditemukan.' };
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
    return { ok: false, error: `Gagal menolak soal: ${error.message}` };
  }

  if (question.contributor_id) {
    await createNotification(
      question.contributor_id,
      'question_rejected',
      `Soal Anda ditolak: ${rejectionReason}`,
      questionId,
    );
  }

  revalidatePath('/admin');
  revalidatePath('/admin/review', 'page');
  revalidatePath('/admin/kontributor', 'page');
  if (question.contributor_id) {
    revalidatePath(`/admin/review/${question.contributor_id}`, 'page');
  }
  return actionOk();
}

export async function flagQuestionNeedsReapproval(questionId: string, reason?: string) {
  const { supabase, user } = await requireUser();

  const normalizedQuestionId = String(questionId ?? '').trim();
  if (!normalizedQuestionId) {
    throw new Error('Question ID wajib diisi.');
  }

  const { data: question, error: questionError } = await supabase
    .from('questions')
    .select('contributor_id')
    .eq('id', normalizedQuestionId)
    .eq('contributor_id', user.id)
    .eq('status', 'approved')
    .single();

  if (questionError || !question) {
    throw new Error('Soal approved milik Anda tidak ditemukan.');
  }

  const detail = reason ? `: ${reason}` : '.';

  const { error: updateError } = await supabase
    .from('questions')
    .update({
      status: 'pending_review',
      rejection_reason: reason ?? null,
      reviewed_at: null,
      reviewed_by: null,
    })
    .eq('id', normalizedQuestionId);

  if (updateError) {
    throw new Error(`Gagal mengembalikan status soal ke pending review: ${updateError.message}`);
  }

  if (question.contributor_id) {
    await createNotification(
      question.contributor_id,
      'question_needs_reapproval',
      `Soal Anda perlu direview ulang${detail}`,
      normalizedQuestionId,
    );
  }

  revalidatePath('/contributor/questions/new');
  revalidatePath('/notifications');
}

export async function applyAsContributor(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  assertRateLimit(user.id, 'contributor-apply');

  const namaLengkap = normalizeText(formData.get('nama_lengkap'), 'Nama lengkap', MAX_NAME_LENGTH);
  const categories = formData
    .getAll('kategori_diminati')
    .map((value) => String(value).trim())
    .filter(Boolean);
  const uniqueCategories = [...new Set(categories)];
  const sumberTahuApp = normalizeText(formData.get('sumber_tahu_app'), 'Sumber tahu aplikasi', 64);
  const alasan = normalizeText(formData.get('alasan'), 'Alasan', 2000);
  const validCategories = ['TWK', 'TIU', 'TKP'];
  const validSources = ['teman', 'media_sosial', 'komunitas', 'lainnya'];

  if (!uniqueCategories.length || uniqueCategories.some((category) => !validCategories.includes(category))) {
    throw new Error('Kategori yang diminati tidak valid.');
  }

  if (!validSources.includes(sumberTahuApp)) {
    throw new Error('Sumber tahu aplikasi tidak valid.');
  }

  if (uniqueCategories.length > 3) {
    throw new Error('Maksimal 3 kategori yang dipilih.');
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
    kategori_diminati: uniqueCategories,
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

  assertRateLimit(user.id, 'question-submit');

  const rawValues: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === 'string') rawValues[key] = value;
  });
  const categoryId = normalizeText(formData.get('category_id'), 'Kategori soal', 128);
  rawValues.type = String(formData.get('question_type') ?? '');
  rawValues.categoryId = categoryId;
  const parsed = questionSubmissionSchema.safeParse(rawValues);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? 'Data soal tidak valid.');
  }
  const values = parsed.data;

  const { data: category, error: categoryError } = await supabase
    .from('categories')
    .select('id')
    .eq('id', categoryId)
    .maybeSingle();

  if (categoryError || !category) {
    throw new Error('Kategori soal tidak valid.');
  }

  const categoryCodeResult = await supabase
    .from('categories')
    .select('code')
    .eq('id', categoryId)
    .single();
  if (categoryCodeResult.error || !categoryCodeResult.data) {
    throw new Error('Tipe kategori soal tidak valid.');
  }
  if (categoryCodeResult.data.code !== values.type) {
    throw new Error('Tipe soal tidak sesuai dengan kategori.');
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

  const { data: createdQuestion, error } = await supabase.from('questions').insert({
    category_id: category.id,
    subcategory: values.subcategory,
    pertanyaan: values.pertanyaan,
    konteks: values.konteks || null,
    tingkat_kesulitan: 'tingkatKesulitan' in values ? values.tingkatKesulitan : null,
    referensi: 'referensi' in values ? values.referensi || null : null,
    pembahasan: values.pembahasan || null,
    konteks_kompetensi: 'konteksKompetensi' in values ? values.konteksKompetensi || null : null,
    contributor_id: user.id,
    status: 'draft',
    submitted_at: null,
  }).select('id').single();

  if (error || !createdQuestion) {
    throw new Error(`Gagal mengirim soal: ${error?.message ?? 'unknown error'}`);
  }

  const { error: optionsError } = await supabase.from('question_options').insert(
    optionLabels.map((label, index) => ({
      question_id: createdQuestion.id,
      label,
      urutan: index + 1,
      teks: values[`option_${label}` as keyof typeof values] ?? null,
      is_kunci_jawaban:
        values.type !== 'TKP' && values.kunciJawaban === label
          ? true
          : values.type === 'TKP'
            ? null
            : false,
      indikator_kualitas:
        values.type === 'TKP' ? values[`indikator_${label}` as keyof typeof values] : null,
      skor: values.type === 'TKP' ? values[`skor_${label}` as keyof typeof values] : null,
    })),
  );

  if (optionsError) {
    throw new Error(`Gagal menyimpan pilihan soal: ${optionsError.message}`);
  }

  const image = formData.get('image');
  const isFigural = values.type === 'TIU' && isFiguralQuestion(values.type, values.subcategory);
  if (isFigural && (!(image instanceof File) || image.size === 0)) {
    throw new Error('Gambar stimulus wajib diunggah untuk soal Figural.');
  }
  if (isFigural) {
    // Figural wajib 1 stimulus + 5 opsi; parent sudah terbuat (butuh ID untuk
    // path storage), jadi setiap kegagalan di bawah membersihkan parent
    // (cascade ke options) + file yang sudah ter-upload.
    const uploadedPaths: string[] = [];
    // Salin ke lokal: narrowing user/createdQuestion hilang di dalam closure.
    const figuralOwnerId = user.id;
    const figuralQuestionId = createdQuestion.id;
    try {
      const stimulusFile = validateFiguralImage(image, 'stimulus');
      const optionFiles = optionLabels.map((label) => ({
        label,
        file: validateFiguralImage(formData.get(`option_image_${label}`), `opsi ${label}`),
      }));

      async function uploadFiguralImage(file: File, storageName: string): Promise<string> {
        const path = `${figuralOwnerId}/${figuralQuestionId}/${storageName}.${figuralExtension(file.type)}`;
        const { error: uploadError } = await supabase.storage
          .from('question-images')
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) {
          throw new Error(`Gagal mengunggah gambar ${storageName}: ${uploadError.message}`);
        }
        uploadedPaths.push(path);
        const { data: publicUrl } = supabase.storage.from('question-images').getPublicUrl(path);
        return publicUrl.publicUrl;
      }

      const stimulusUrl = await uploadFiguralImage(stimulusFile, 'stimulus');
      const optionUrls = await Promise.all(
        optionFiles.map(async ({ label, file }) => ({
          label,
          url: await uploadFiguralImage(file, label),
        })),
      );

      const { error: stimulusUpdateError } = await supabase
        .from('questions')
        .update({
          image_url: stimulusUrl,
          image_alt_text: values.imageAltText || null,
        })
        .eq('id', createdQuestion.id);
      if (stimulusUpdateError) {
        throw new Error(`Gagal menyimpan gambar stimulus: ${stimulusUpdateError.message}`);
      }

      for (const { label, url } of optionUrls) {
        const { error: optionUpdateError } = await supabase
          .from('question_options')
          .update({ image_url: url })
          .eq('question_id', createdQuestion.id)
          .eq('label', label);
        if (optionUpdateError) {
          throw new Error(`Gagal menyimpan gambar opsi ${label}: ${optionUpdateError.message}`);
        }
      }

      const { error: imagesError } = await supabase.from('question_images').insert([
        { question_id: createdQuestion.id, image_url: stimulusUrl, urutan: 1, label: 'Stimulus' },
        ...optionUrls.map(({ label, url }, optionIndex) => ({
          question_id: createdQuestion.id,
          image_url: url,
          urutan: optionIndex + 2,
          label: `Opsi ${label}`,
        })),
      ]);
      if (imagesError) {
        throw new Error(`Gagal menyimpan referensi gambar: ${imagesError.message}`);
      }
    } catch (error) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('question-images').remove(uploadedPaths);
      }
      await supabase.from('questions').delete().eq('id', createdQuestion.id);
      throw error;
    }

    revalidatePath('/contributor/questions');
    redirect('/contributor/questions?saved=1');
  }
  if (values.type === 'TIU' && image instanceof File && image.size > 0) {
    if (image.size > 5 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) {
      throw new Error('Gambar harus PNG, JPEG, atau WebP dengan ukuran maksimal 5 MB.');
    }
    const extension = image.type.split('/')[1] === 'jpeg' ? 'jpg' : image.type.split('/')[1];
    const path = `${user.id}/${createdQuestion.id}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from('question-images')
      .upload(path, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      throw new Error(`Gagal mengunggah gambar: ${uploadError.message}`);
    }
    const { data: publicUrl } = supabase.storage.from('question-images').getPublicUrl(path);
    const { error: questionImageUpdateError } = await supabase
      .from('questions')
      .update({
        image_url: publicUrl.publicUrl,
        image_alt_text: values.imageAltText || null,
      })
      .eq('id', createdQuestion.id);
    if (questionImageUpdateError) {
      throw new Error(`Gagal menyimpan metadata gambar: ${questionImageUpdateError.message}`);
    }
    const { error: imageError } = await supabase.from('question_images').insert({
      question_id: createdQuestion.id,
      image_url: publicUrl.publicUrl,
      urutan: 1,
      label: 'Soal',
    });
    if (imageError) {
      throw new Error(`Gagal menyimpan referensi gambar: ${imageError.message}`);
    }
  }

  redirect('/contributor/questions?saved=1');
}

export async function submitQuestionsForReview(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  assertRateLimit(user.id, 'question-submit-review');

  const rawIds = formData
    .getAll('questionIds')
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
  const questionIds = [...new Set(rawIds)];

  if (!questionIds.length) {
    throw new Error('Pilih minimal satu soal untuk diajukan.');
  }

  if (questionIds.length > 100) {
    throw new Error('Maksimal 100 soal per pengajuan.');
  }

  if (questionIds.some((id) => id.length > 128)) {
    throw new Error('ID soal tidak valid.');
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

  const { data: owned, error: ownedError } = await supabase
    .from('questions')
    .select('id, status')
    .eq('contributor_id', user.id)
    .in('id', questionIds);

  if (ownedError) {
    throw new Error(`Gagal memuat soal: ${ownedError.message}`);
  }

  if (!owned || owned.length !== questionIds.length) {
    throw new Error('Beberapa soal tidak ditemukan atau bukan milik Anda.');
  }

  const submittable = owned.filter((item) => item.status === 'draft' || item.status === 'rejected');
  if (submittable.length !== questionIds.length) {
    throw new Error('Hanya soal draft atau rejected yang dapat diajukan untuk review.');
  }

  const { error } = await supabase
    .from('questions')
    .update({ status: 'pending_review', submitted_at: new Date().toISOString(), rejection_reason: null, reviewed_at: null, reviewed_by: null })
    .eq('contributor_id', user.id)
    .in('id', questionIds)
    .in('status', ['draft', 'rejected']);

  if (error) {
    throw new Error(`Gagal mengajukan soal: ${error.message}`);
  }

  revalidatePath('/contributor/questions');
  revalidatePath('/contributor/questions/new');
  redirect('/contributor/questions?submitted=1');
}

export type BulkImportReport = {
  imported: number;
  failed: Array<{ index: number; error: string }>;
};

const MAX_BULK_IMPORT_ROWS = 100;

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

async function requireBulkImporter(): Promise<{
  supabase: SupabaseServerClient;
  userId: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error('Anda harus login.');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError) {
    throw new Error('Gagal memuat profil.');
  }

  if (!isSuperuser(profile?.role)) {
    const { data: approvedApplication } = await supabase
      .from('contributor_applications')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'approved')
      .maybeSingle();
    if (!approvedApplication) {
      throw new Error('Hanya contributor approved atau superuser yang dapat mengimpor soal.');
    }
  }

  return { supabase, userId: user.id };
}

async function loadCategoryMap(supabase: SupabaseServerClient): Promise<Map<string, string>> {
  const { data: categories, error: categoryError } = await supabase
    .from('categories')
    .select('id, code');
  if (categoryError || !categories) {
    throw new Error('Gagal memuat kategori.');
  }
  return new Map(categories.map((c) => [String(c.code).toUpperCase(), c.id]));
}

async function insertDraftQuestionWithOptions(
  supabase: SupabaseServerClient,
  userId: string,
  categoryId: string,
  values: QuestionSubmission,
): Promise<string> {
  const { data: createdQuestion, error } = await supabase
    .from('questions')
    .insert({
      category_id: categoryId,
      subcategory: values.subcategory,
      pertanyaan: values.pertanyaan,
      konteks: values.konteks || null,
      tingkat_kesulitan: 'tingkatKesulitan' in values ? values.tingkatKesulitan : null,
      referensi: 'referensi' in values ? values.referensi || null : null,
      pembahasan: values.pembahasan || null,
      konteks_kompetensi: 'konteksKompetensi' in values ? values.konteksKompetensi || null : null,
      contributor_id: userId,
      status: 'draft',
      submitted_at: null,
    })
    .select('id')
    .single();

  if (error || !createdQuestion) {
    throw new Error(`Gagal menyimpan soal: ${error?.message ?? 'unknown error'}`);
  }

  const { error: optionsError } = await supabase.from('question_options').insert(
    optionLabels.map((label, optionIndex) => ({
      question_id: createdQuestion.id,
      label,
      urutan: optionIndex + 1,
      teks: values[`option_${label}` as keyof typeof values] ?? null,
      is_kunci_jawaban:
        values.type !== 'TKP' && values.kunciJawaban === label
          ? true
          : values.type === 'TKP'
            ? null
            : false,
      indikator_kualitas:
        values.type === 'TKP' ? values[`indikator_${label}` as keyof typeof values] : null,
      skor: values.type === 'TKP' ? values[`skor_${label}` as keyof typeof values] : null,
    })),
  );

  if (optionsError) {
    await supabase.from('questions').delete().eq('id', createdQuestion.id);
    throw new Error(`Gagal menyimpan pilihan soal: ${optionsError.message}`);
  }

  return createdQuestion.id;
}

export async function importBulkQuestions(input: {
  items: unknown[];
}): Promise<BulkImportReport> {
  const { supabase, userId } = await requireBulkImporter();

  assertRateLimit(userId, 'question-bulk-import');

  const items = Array.isArray(input?.items) ? input.items : [];
  if (items.length === 0) {
    throw new Error('Tidak ada baris valid untuk diimpor.');
  }
  if (items.length > MAX_BULK_IMPORT_ROWS) {
    throw new Error(`Maksimal ${MAX_BULK_IMPORT_ROWS} soal per import.`);
  }

  const categoryByCode = await loadCategoryMap(supabase);

  const report: BulkImportReport = { imported: 0, failed: [] };

  for (let i = 0; i < items.length; i += 1) {
    const rowNumber = i + 1;
    const raw = (items[i] ?? {}) as Record<string, unknown>;
    const type = String(raw.type ?? '').trim().toUpperCase();
    const categoryId = categoryByCode.get(type);

    if (!categoryId) {
      report.failed.push({ index: rowNumber, error: 'Tipe soal tidak valid.' });
      continue;
    }
    if (type === 'TIU' && String(raw.subcategory ?? '').trim().toLowerCase() === 'figural') {
      report.failed.push({
        index: rowNumber,
        error: 'Soal Figural wajib lewat bulk Figural (CSV+ZIP) atau form satuan.',
      });
      continue;
    }

    const parsed = questionSubmissionSchema.safeParse({ ...(raw as object), type, categoryId });
    if (!parsed.success) {
      report.failed.push({
        index: rowNumber,
        error: parsed.error.issues[0]?.message ?? 'Data soal tidak valid.',
      });
      continue;
    }

    try {
      await insertDraftQuestionWithOptions(supabase, userId, categoryId, parsed.data);
      report.imported += 1;
    } catch (error) {
      report.failed.push({
        index: rowNumber,
        error: error instanceof Error ? error.message : 'Gagal menyimpan soal.',
      });
    }
  }

  revalidatePath('/contributor/questions');
  revalidatePath('/admin/review', 'page');
  return report;
}

export async function importFiguralBulk(formData: FormData): Promise<BulkImportReport> {
  const { supabase, userId } = await requireBulkImporter();

  assertRateLimit(userId, 'question-figural-bulk-import');

  let items: Array<Record<string, unknown>>;
  try {
    const parsedItems: unknown = JSON.parse(String(formData.get('items') ?? '[]'));
    if (!Array.isArray(parsedItems)) throw new Error('invalid items');
    items = parsedItems as Array<Record<string, unknown>>;
  } catch {
    throw new Error('Payload soal tidak valid.');
  }

  if (items.length === 0) {
    throw new Error('Tidak ada baris valid untuk diimpor.');
  }
  if (items.length > MAX_BULK_IMPORT_ROWS) {
    throw new Error(`Maksimal ${MAX_BULK_IMPORT_ROWS} soal per import.`);
  }

  const categoryByCode = await loadCategoryMap(supabase);
  const report: BulkImportReport = { imported: 0, failed: [] };

  for (const raw of items) {
    const csvIndex = Number(raw.csvIndex) || 0;
    const fail = (error: string) => report.failed.push({ index: csvIndex, error });

    const type = String(raw.type ?? '').trim().toUpperCase();
    const categoryId = categoryByCode.get(type);
    if (type !== 'TIU' || !categoryId) {
      fail('Bulk Figural khusus soal TIU.');
      continue;
    }
    if (String(raw.subcategory ?? '').trim().toLowerCase() !== 'figural') {
      fail('Bulk Figural khusus subkategori Figural — gunakan bulk CSV teks.');
      continue;
    }

    const parsed = questionSubmissionSchema.safeParse({ ...(raw as object), type, categoryId });
    if (!parsed.success) {
      fail(parsed.error.issues[0]?.message ?? 'Data soal tidak valid.');
      continue;
    }
    const values = parsed.data;

    const fileRefs = (raw.files ?? {}) as Record<string, string>;
    const missingSlots = FIGURAL_FILE_SLOTS.filter((slot) => !String(fileRefs[slot] ?? '').trim());
    if (missingSlots.length > 0) {
      fail(`Referensi file kosong untuk: ${missingSlots.join(', ')}.`);
      continue;
    }

    let questionId: string;
    try {
      questionId = await insertDraftQuestionWithOptions(supabase, userId, categoryId, values);
    } catch (error) {
      fail(error instanceof Error ? error.message : 'Gagal menyimpan soal.');
      continue;
    }

    const uploadedPaths: string[] = [];
    try {
      const urls = {} as Record<FiguralFileSlot, string>;
      for (const slot of FIGURAL_FILE_SLOTS) {
        const label = slot === 'stimulus' ? 'stimulus' : `opsi ${slot}`;
        const file = validateFiguralImage(formData.get(`img_${csvIndex}_${slot}`), label);
        const path = `${userId}/${questionId}/${slot}.${figuralExtension(file.type)}`;
        const { error: uploadError } = await supabase.storage
          .from('question-images')
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) {
          throw new Error(`Gagal mengunggah gambar ${label}: ${uploadError.message}`);
        }
        uploadedPaths.push(path);
        urls[slot] = supabase.storage.from('question-images').getPublicUrl(path).data.publicUrl;
      }

      const altText =
        String(raw.stimulus_alt ?? '').trim() ||
        ('imageAltText' in values ? values.imageAltText || null : null);

      const { error: stimulusError } = await supabase
        .from('questions')
        .update({ image_url: urls.stimulus, image_alt_text: altText })
        .eq('id', questionId);
      if (stimulusError) {
        throw new Error(`Gagal menyimpan gambar stimulus: ${stimulusError.message}`);
      }

      for (const label of optionLabels) {
        const { error: optionError } = await supabase
          .from('question_options')
          .update({ image_url: urls[label] })
          .eq('question_id', questionId)
          .eq('label', label);
        if (optionError) {
          throw new Error(`Gagal menyimpan gambar opsi ${label}: ${optionError.message}`);
        }
      }

      const { error: imagesError } = await supabase.from('question_images').insert([
        { question_id: questionId, image_url: urls.stimulus, urutan: 1, label: 'Stimulus' },
        ...optionLabels.map((label, optionIndex) => ({
          question_id: questionId,
          image_url: urls[label],
          urutan: optionIndex + 2,
          label: `Opsi ${label}`,
        })),
      ]);
      if (imagesError) {
        throw new Error(`Gagal menyimpan referensi gambar: ${imagesError.message}`);
      }

      report.imported += 1;
    } catch (error) {
      if (uploadedPaths.length > 0) {
        await supabase.storage.from('question-images').remove(uploadedPaths);
      }
      await supabase.from('questions').delete().eq('id', questionId);
      fail(error instanceof Error ? error.message : 'Gagal mengimpor baris Figural.');
    }
  }

  revalidatePath('/contributor/questions');
  revalidatePath('/admin/review', 'page');
  return report;
}
