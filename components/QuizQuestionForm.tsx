'use client';

import Image from 'next/image';
import { useState } from 'react';

import { submitAttempt, submitFilteredAttempt } from '@/app/actions';
import QuestionMap from '@/components/QuestionMap';

type QuizQuestion = {
  id: string;
  pertanyaan: string;
  image_url: string | null;
  image_alt_text: string | null;
  question_options: Array<{
    id: string;
    label: 'A' | 'B' | 'C' | 'D' | 'E';
    teks: string | null;
    image_url: string | null;
  }>;
};

type QuizQuestionFormProps = {
  categoryCode: string;
  clusterOwnerId: string | null;
  questions: QuizQuestion[];
  /** Bila diisi, submit lewat RPC filtered (mode fokus subkategori). */
  filterSubcategory?: string | null;
};

export default function QuizQuestionForm({
  categoryCode,
  clusterOwnerId,
  questions,
  filterSubcategory,
}: QuizQuestionFormProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const currentQuestion = questions[currentIndex];

  function selectAnswer(answer: string) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [currentQuestion.id]: answer,
    }));
  }

  async function handleSubmit() {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const payload = questions.map((question) => ({
        questionId: question.id,
        selectedOptionId: answers[question.id] ?? null,
      }));
      if (filterSubcategory) {
        await submitFilteredAttempt({
          categoryCode,
          subcategory: filterSubcategory,
          answers: payload,
        });
      } else {
        await submitAttempt({
          categoryCode,
          clusterOwnerId,
          answers: payload,
        });
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal menyimpan jawaban.',
      );
      setIsSubmitting(false);
    }
  }

  if (!currentQuestion) {
    return null;
  }

  return (
    <div className="mt-8">
      <div className="mb-6 flex items-center justify-between text-sm text-ink-muted">
        <span>
          Soal {currentIndex + 1} dari {questions.length}
        </span>
        <span>{Math.round(((currentIndex + 1) / questions.length) * 100)}%</span>
      </div>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-accent transition-all"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>
      <div className="mb-8">
        <QuestionMap
          total={questions.length}
          currentIndex={currentIndex}
          isAnswered={(index) => answers[questions[index].id] != null}
          onJump={setCurrentIndex}
        />
      </div>

      <h2 className="text-[18px] font-bold leading-relaxed text-ink">
        {currentQuestion.pertanyaan}
      </h2>
      {currentQuestion.image_url && (
        <figure className="mt-4 overflow-hidden rounded-lg border border-slate-200">
          <div className="relative aspect-video w-full bg-slate-100">
            <Image
              src={currentQuestion.image_url}
              alt={currentQuestion.image_alt_text ?? 'Gambar soal'}
              fill
              sizes="(min-width: 768px) 672px, 100vw"
              className="object-contain"
            />
          </div>
        </figure>
      )}
      <div className="mt-6 space-y-3">
        {currentQuestion.question_options.map((option) => {
          const isSelected = answers[currentQuestion.id] === option.id;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => selectAnswer(option.id)}
              className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                isSelected
                  ? 'border-accent bg-accent/10 ring-1 ring-accent'
                  : 'border-slate-200 hover:border-slate-400'
              }`}
            >
              <span className="font-semibold text-accent">{option.label}.</span>
              <span className="min-w-0 flex-1">
                {option.image_url && (
                  <span className="relative mb-2 block aspect-video w-full overflow-hidden rounded-md bg-slate-100">
                    <Image
                      src={option.image_url}
                      alt={`Gambar opsi ${option.label}`}
                      fill
                      sizes="(min-width: 768px) 600px, 100vw"
                      className="object-contain"
                    />
                  </span>
                )}
                {option.teks && <span className="text-ink">{option.teks}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {errorMessage && (
        <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      <div className="mt-8 flex justify-between gap-3">
        <button
          type="button"
          onClick={() => setCurrentIndex((index) => index - 1)}
          disabled={currentIndex === 0 || isSubmitting}
          className="rounded-full border border-ink bg-white px-5 py-3 text-sm font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sebelumnya
        </button>
        {currentIndex < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIndex((index) => index + 1)}
            disabled={isSubmitting}
            className="rounded-full bg-ink px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
          >
            Berikutnya →
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="rounded-full bg-ink px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
          >
            {isSubmitting ? 'Menyimpan...' : 'Submit jawaban'}
          </button>
        )}
      </div>
    </div>
  );
}
