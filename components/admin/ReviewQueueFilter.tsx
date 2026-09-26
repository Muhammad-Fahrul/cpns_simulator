'use client';

import { useMemo, useState } from 'react';

import FilterSelect from '@/components/FilterSelect';
import { QuestionReviewCard, type QuestionForReview } from '@/components/admin/QuestionReviewCard';

function categoryCode(question: QuestionForReview): string {
  const categories = question.categories;
  return (Array.isArray(categories) ? categories[0]?.code : categories?.code) ?? '';
}

export default function ReviewQueueFilter({
  questions,
  contributorNames,
}: {
  questions: QuestionForReview[];
  contributorNames: Record<string, string>;
}) {
  const [cat, setCat] = useState('');

  const options = useMemo(() => {
    const codes = [...new Set(questions.map(categoryCode).filter(Boolean))].sort();
    return [{ value: '', label: 'Semua kategori' }, ...codes.map((code) => ({ value: code, label: code }))];
  }, [questions]);

  const visible = cat ? questions.filter((q) => categoryCode(q) === cat) : questions;

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <FilterSelect name="cat" label="Kategori" value={cat} options={options} onSelect={setCat} />
      </div>
      {visible.map((question) => (
        <QuestionReviewCard
          key={question.id}
          question={question}
          contributorName={contributorNames[question.contributor_id ?? ''] ?? 'Contributor'}
        />
      ))}
      {visible.length === 0 && <p className="text-sm text-ink-muted">Tidak ada antrean.</p>}
    </div>
  );
}
