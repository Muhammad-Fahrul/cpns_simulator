import Image from 'next/image';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server';

type ResultPageProps = {
  params: Promise<{ attemptId: string }>;
};

export default async function ResultPage({ params }: ResultPageProps) {
  const { attemptId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Kunci + pembahasan tidak lagi dibaca via SELECT langsung (kolomnya
  // dicabut dari GRANT, issue #50) — review memakai RPC security definer
  // yang hanya membuka kunci untuk attempt milik user ini (atau superuser).
  const { data: reviewData, error } = await supabase.rpc('get_attempt_review', {
    p_attempt_id: attemptId,
  });

  if (error || !reviewData) {
    notFound();
  }

  const review = reviewData as {
    attempt: {
      id: string;
      total_questions: number;
      correct_answers: number;
      score: number;
      completed_at: string;
      categories: { code: string; name: string } | Array<{ code: string; name: string }>;
    };
    answers: Array<{
      question_id: string;
      selected_option_id: string | null;
      is_correct: boolean;
      skor_diperoleh: number | null;
    }>;
    questions: Array<{
      id: string;
      pertanyaan: string;
      pembahasan: string | null;
      image_url: string | null;
      image_alt_text: string | null;
      question_options: Array<{
        id: string;
        label: string;
        teks: string | null;
        image_url: string | null;
        is_kunci_jawaban: boolean | null;
      }>;
    }>;
  };

  const attempt = review.attempt;
  const submittedAnswers = review.answers ?? [];
  const questions = review.questions ?? [];

  const category = Array.isArray(attempt.categories)
    ? attempt.categories[0]
    : attempt.categories;

  const questionsById = new Map(questions.map((question) => [question.id, question]));
  const reviewItems = submittedAnswers
    .map((answer) => ({
      answer,
      question: questionsById.get(answer.question_id),
    }));
  const incorrectAnswers = attempt.total_questions - attempt.correct_answers;

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-10">
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-600">
            Hasil latihan
          </p>
          <h1 className="mt-3 text-3xl font-bold text-slate-900">
            {category?.code ?? 'Kategori'}
          </h1>
          <p className="mt-8 text-6xl font-bold text-blue-600">{attempt.score}</p>
          <p className="mt-2 text-slate-600">Nilai akhir</p>
          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-4">
            <div className="rounded-lg bg-emerald-50 p-4">
              <p className="text-2xl font-bold text-emerald-700">{attempt.correct_answers}</p>
              <p className="text-sm text-emerald-800">Benar</p>
            </div>
            <div className="rounded-lg bg-red-50 p-4">
              <p className="text-2xl font-bold text-red-700">{incorrectAnswers}</p>
              <p className="text-sm text-red-800">Salah</p>
            </div>
          </div>
        </div>

        <section className="mt-8 space-y-4">
          <h2 className="text-2xl font-bold text-slate-900">Review jawaban</h2>
          {reviewItems.map(({ answer, question }, index) => (
            <article
              key={answer.question_id}
              className={`rounded-xl border-l-4 bg-white p-6 shadow-sm ${
                answer.is_correct ? 'border-emerald-500' : 'border-red-500'
              }`}
            >
              {!question ? (
                <p className="font-semibold text-slate-700">
                  Soal {index + 1} tidak lagi tersedia karena akses ke cluster telah
                  dicabut atau soal dihapus. Nilai attempt tetap tersimpan.
                </p>
              ) : (
                <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="font-semibold text-slate-900">
                  Soal {index + 1}. {question.pertanyaan}
                </p>
                <span
                  className={`rounded-full px-3 py-1 text-sm font-semibold ${
                    answer.is_correct
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {answer.is_correct ? 'Benar' : 'Salah'}
                </span>
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <p className="rounded-lg bg-slate-50 p-3 text-slate-700">
                  Jawaban Anda:{' '}
                  <strong>
                    {answer.selected_option_id
                      ? question.question_options.find((option) => option.id === answer.selected_option_id)?.label ?? 'Tidak diketahui'
                      : 'Tidak dijawab'}
                  </strong>
                </p>
                <p className="rounded-lg bg-blue-50 p-3 text-blue-900">
                  Kunci jawaban:{' '}
                  <strong>
                    {question.question_options.find((option) => option.is_kunci_jawaban)?.label ?? '-'}
                  </strong>
                </p>
              </div>
              {question.image_url && (
                <figure className="mt-4 overflow-hidden rounded-lg border border-slate-200">
                  <div className="relative aspect-video w-full bg-slate-100">
                    <Image
                      src={question.image_url}
                      alt={question.image_alt_text ?? 'Gambar soal'}
                      fill
                      sizes="(min-width: 768px) 768px, 100vw"
                      className="object-contain"
                    />
                  </div>
                </figure>
              )}
              {question.question_options.some((option) => option.image_url) && (
                <div className="mt-4 grid gap-2 sm:grid-cols-5">
                  {question.question_options.map((option) => (
                    <figure
                      key={option.id}
                      className={`overflow-hidden rounded-lg border p-1 text-center ${
                        option.id === answer.selected_option_id
                          ? 'border-blue-500'
                          : option.is_kunci_jawaban
                            ? 'border-emerald-500'
                            : 'border-slate-200'
                      }`}
                    >
                      {option.image_url && (
                        <span className="relative block aspect-square w-full overflow-hidden rounded-md bg-slate-100">
                          <Image
                            src={option.image_url}
                            alt={`Gambar opsi ${option.label}`}
                            fill
                            sizes="150px"
                            className="object-contain"
                          />
                        </span>
                      )}
                      <figcaption className="py-1 text-xs font-semibold text-slate-700">
                        {option.label}
                        {option.id === answer.selected_option_id ? ' (Anda)' : ''}
                        {option.is_kunci_jawaban ? ' (Kunci)' : ''}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              )}
              {question.pembahasan && (
                <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
                  <strong>Pembahasan:</strong> {question.pembahasan}
                </p>
              )}
                </>
              )}
            </article>
          ))}
        </section>

        <Link
          href="/"
          className="mt-8 inline-block rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
        >
          Kembali ke kategori
        </Link>
      </div>
    </main>
  );
}
