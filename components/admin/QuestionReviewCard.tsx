'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { approveQuestion, rejectQuestion } from '@/app/actions';
import { ApproveForm, RejectForm } from '@/components/admin/ApproveRejectButtons';
import QuestionDetailModal from '@/components/QuestionDetailModal';
import { kunciClass, scoreClassDefault, tkpScoreClass } from '@/lib/tkp-colors';

export type ReviewQuestionOption = {
  id: string;
  label: string | null;
  teks: string | null;
  image_url: string | null;
  is_kunci_jawaban: boolean | null;
  indikator_kualitas: string | null;
  skor: number | null;
  urutan: number | null;
};

export type ReviewQuestionImage = {
  id: string;
  image_url: string | null;
  label: string | null;
  urutan: number | null;
};

export type ReviewQuestionCategory = {
  code: string | null;
  name?: string | null;
};

// Shape returned by the pending-review question query shared by the admin
// dashboard and the per-contributor review page. `categories` may come back
// as an object or a one-item array depending on the relation.
export type QuestionForReview = {
  id: string;
  pertanyaan: string | null;
  subcategory: string | null;
  konteks: string | null;
  pembahasan: string | null;
  image_url: string | null;
  image_alt_text: string | null;
  contributor_id: string | null;
  categories: ReviewQuestionCategory | ReviewQuestionCategory[] | null;
  question_options: ReviewQuestionOption[] | null;
  question_images: ReviewQuestionImage[] | null;
};

type QuestionReviewCardProps = {
  question: QuestionForReview;
  contributorName: string;
};

function QuestionFigure({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption?: string | null;
}) {
  return (
    <figure className="overflow-hidden rounded-lg border border-slate-200">
      <div className="relative aspect-video w-full bg-slate-100">
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(min-width: 1024px) 33vw, 100vw"
          loading="lazy"
          className="object-contain"
        />
      </div>
      {caption ? (
        <figcaption className="border-t border-slate-100 px-3 py-2 text-xs text-ink-muted">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function QuestionReviewCard({ question, contributorName }: QuestionReviewCardProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const category = Array.isArray(question.categories)
    ? question.categories[0]
    : question.categories;
  const options = Array.isArray(question.question_options)
    ? [...question.question_options].sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0))
    : [];
  const extraImages = Array.isArray(question.question_images)
    ? [...question.question_images].sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0))
    : [];
  const isTkp = category?.code === 'TKP';
  const keyOption = options.find((option) => option.is_kunci_jawaban);

  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-accent">
            {category?.code ?? 'Kategori'}, {question.subcategory ?? 'Umum'}
          </p>
          <h3 className="mt-1 text-xl font-bold text-ink">{question.pertanyaan}</h3>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          Pending review
        </span>
        <button
          type="button"
          onClick={() => setDetailOpen(true)}
          className="rounded-full border border-ink bg-white px-3 py-1 text-xs font-medium text-ink"
        >
          Detail
        </button>
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        Contributor:{' '}
        {question.contributor_id ? (
          <Link
            href={`/admin/review/${question.contributor_id}`}
            className="font-semibold text-accent hover:underline"
          >
            {contributorName}
          </Link>
        ) : (
          '-'
        )}
      </p>
      {question.konteks && (
        <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          <strong>Konteks:</strong> {question.konteks}
        </div>
      )}
      {question.image_url && (
        <div className="mt-4">
          <QuestionFigure
            src={question.image_url}
            alt={question.image_alt_text ?? 'Gambar soal'}
          />
        </div>
      )}
      {extraImages.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {extraImages.map(
            (image) =>
              image.image_url && (
                <QuestionFigure
                  key={image.id}
                  src={image.image_url}
                  alt={image.label ?? 'Gambar soal'}
                  caption={image.label}
                />
              ),
          )}
        </div>
      )}
      <div className="mt-4 space-y-2">
        <p className="text-xs font-semibold tracking-wide text-ink-muted">
          {isTkp ? 'Respons dan skor TKP' : 'Pilihan jawaban, kunci ditandai'}
        </p>
        {options.map((option) => (
          <div
            key={option.id}
            className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${
              option.is_kunci_jawaban
                ? kunciClass
                : isTkp
                  ? tkpScoreClass(option.skor)
                  : scoreClassDefault
            }`}
          >
            <span className="min-w-0 flex-1">
              <strong>{option.label}. </strong>
              {option.image_url && (
                <span className="relative my-2 block aspect-video w-full overflow-hidden rounded-md bg-slate-100">
                  <Image
                    src={option.image_url}
                    alt={`Gambar opsi ${option.label ?? ''}`}
                    fill
                    sizes="(min-width: 1024px) 33vw, 100vw"
                    loading="lazy"
                    className="object-contain"
                  />
                </span>
              )}
              {option.teks}
              {isTkp && option.indikator_kualitas && (
                <span className="ml-2 text-xs opacity-80">({option.indikator_kualitas})</span>
              )}
            </span>
            {isTkp && option.skor != null ? (
              <strong className="shrink-0 rounded-full bg-white/70 px-2 py-1 text-xs">
                Skor {option.skor}
              </strong>
            ) : option.is_kunci_jawaban ? (
              <strong className="shrink-0 rounded-full bg-emerald-600 px-2 py-1 text-xs text-white">
                Kunci jawaban
              </strong>
            ) : null}
          </div>
        ))}
      </div>
      {question.pembahasan && (
        <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
          <strong>Pembahasan:</strong> {question.pembahasan}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <ApproveForm
          action={approveQuestion}
          entityField="questionId"
          entityValue={question.id}
        />
        <RejectForm
          action={rejectQuestion}
          entityField="questionId"
          entityValue={question.id}
        />
      </div>
      {detailOpen && (
        <QuestionDetailModal
          data={{
            pertanyaan: question.pertanyaan,
            subcategory: question.subcategory,
            categoryCode: category?.code ?? null,
            status: 'pending_review',
            pembahasan: question.pembahasan,
            image_url: question.image_url,
            image_alt_text: question.image_alt_text,
            kunciLabel: isTkp ? null : (keyOption?.label ?? null),
            options: options.map((option) => ({
              id: option.id,
              label: option.label,
              teks: option.teks,
              image_url: option.image_url,
            })),
          }}
          onClose={() => setDetailOpen(false)}
        />
      )}
    </article>
  );
}
