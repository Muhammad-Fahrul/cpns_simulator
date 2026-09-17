'use client';

import { useState } from 'react';

import { submitAttempt } from '@/app/actions';

type QuizQuestion = {
  id: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e: string;
};

type QuizQuestionFormProps = {
  categoryCode: string;
  clusterOwnerId: string | null;
  questions: QuizQuestion[];
};

const options = ['A', 'B', 'C', 'D', 'E'] as const;
type Answer = (typeof options)[number];

export default function QuizQuestionForm({
  categoryCode,
  clusterOwnerId,
  questions,
}: QuizQuestionFormProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer | null>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const currentQuestion = questions[currentIndex];

  function selectAnswer(answer: Answer) {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [currentQuestion.id]: answer,
    }));
  }

  async function handleSubmit() {
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await submitAttempt({
        categoryCode,
        clusterOwnerId,
        answers: questions.map((question) => ({
          questionId: question.id,
          selectedAnswer: answers[question.id] ?? null,
        })),
      });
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
      <div className="mb-6 flex items-center justify-between text-sm text-slate-600">
        <span>
          Soal {currentIndex + 1} dari {questions.length}
        </span>
        <span>{Math.round(((currentIndex + 1) / questions.length) * 100)}%</span>
      </div>
      <div className="mb-8 h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-blue-600 transition-all"
          style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
        />
      </div>

      <h2 className="text-xl font-semibold leading-relaxed text-slate-900">
        {currentQuestion.question}
      </h2>
      <div className="mt-6 space-y-3">
        {options.map((option) => {
          const optionKey = `option_${option.toLowerCase()}` as keyof QuizQuestion;
          const isSelected = answers[currentQuestion.id] === option;

          return (
            <button
              key={option}
              type="button"
              onClick={() => selectAnswer(option)}
              className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left transition ${
                isSelected
                  ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'
                  : 'border-slate-200 hover:border-blue-300'
              }`}
            >
              <span className="font-semibold text-blue-700">{option}.</span>
              <span className="text-slate-700">{currentQuestion[optionKey]}</span>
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
          className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40"
        >
          Sebelumnya
        </button>
        {currentIndex < questions.length - 1 ? (
          <button
            type="button"
            onClick={() => setCurrentIndex((index) => index + 1)}
            disabled={isSubmitting}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Berikutnya
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="rounded-lg bg-emerald-600 px-5 py-3 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Menyimpan...' : 'Submit jawaban'}
          </button>
        )}
      </div>
    </div>
  );
}
