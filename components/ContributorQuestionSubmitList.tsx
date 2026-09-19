'use client';

import { useMemo, useState } from 'react';

import { submitQuestionsForReview } from '@/app/actions';
import { canSubmitQuestionForReview, type QuestionStatus } from '@/lib/contributor/status';

type QuestionRow = {
  id: string;
  pertanyaan: string | null;
  subcategory: string | null;
  status: string | null;
  submitted_at: string | null;
  rejection_reason: string | null;
  categories: { code: string | null; name?: string | null } | { code: string | null; name?: string | null }[] | null;
};

function categoryCode(row: QuestionRow): string {
  if (Array.isArray(row.categories)) return row.categories[0]?.code ?? '-';
  return row.categories?.code ?? '-';
}

function isSubmittable(status: string | null): boolean {
  if (status !== 'draft' && status !== 'rejected' && status !== 'pending_review' && status !== 'approved') {
    return false;
  }
  return canSubmitQuestionForReview(status as QuestionStatus);
}

const statusStyle: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  pending_review: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-700',
};

const statusLabel: Record<string, string> = {
  draft: 'Draft',
  pending_review: 'Menunggu review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export default function ContributorQuestionSubmitList({ questions }: { questions: QuestionRow[] }) {
  const submittableIds = useMemo(
    () => questions.filter((q) => isSubmittable(q.status)).map((q) => q.id),
    [questions],
  );
  const [selected, setSelected] = useState<string[]>([]);

  const allSelected = submittableIds.length > 0 && selected.length === submittableIds.length;

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelected(allSelected ? [] : submittableIds);
  }

  if (!questions.length) {
    return (
      <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
        Belum ada soal. Tambah soal pertama Anda sebagai draft.
      </p>
    );
  }

  return (
    <form action={submitQuestionsForReview} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {submittableIds.length} soal dapat diajukan. {selected.length} dipilih.
        </p>
        {submittableIds.length > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={allSelected} onChange={toggleAll} />
            Pilih semua yang bisa diajukan
          </label>
        )}
      </div>

      <ul className="space-y-3">
        {questions.map((question) => {
          const canSubmit = isSubmittable(question.status);
          const checked = selected.includes(question.id);
          return (
            <li
              key={question.id}
              className={`rounded-lg border p-4 ${checked ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200'}`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  name="questionIds"
                  value={question.id}
                  checked={checked}
                  disabled={!canSubmit}
                  onChange={() => toggle(question.id)}
                  aria-label={`Pilih soal ${question.pertanyaan?.slice(0, 40) ?? question.id}`}
                  className="mt-1 h-4 w-4"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">
                      {categoryCode(question)}, {question.subcategory ?? 'Umum'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusStyle[question.status ?? ''] ?? 'bg-slate-100 text-slate-700'}`}
                    >
                      {statusLabel[question.status ?? ''] ?? question.status}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm font-medium text-slate-900">
                    {question.pertanyaan ?? '(tanpa teks)'}
                  </p>
                  {question.status === 'rejected' && question.rejection_reason && (
                    <p className="mt-1 text-xs text-red-700">Alasan ditolak: {question.rejection_reason}</p>
                  )}
                  {question.status === 'pending_review' && (
                    <p className="mt-1 text-xs text-slate-500">Sedang direview superuser, tidak dapat diubah.</p>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <button
        type="submit"
        disabled={!selected.length}
        className="w-full rounded-lg bg-blue-600 px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Ajukan untuk review{selected.length ? ` (${selected.length})` : ''}
      </button>
    </form>
  );
}
