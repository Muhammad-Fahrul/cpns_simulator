'use server';

import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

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
