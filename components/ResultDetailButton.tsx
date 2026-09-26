'use client';

import { useState } from 'react';

import QuestionDetailModal, { type DetailData } from '@/components/QuestionDetailModal';

export default function ResultDetailButton({ data }: { data: DetailData }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 rounded-full border border-ink bg-white px-4 py-1.5 text-sm font-medium text-ink"
      >
        Detail
      </button>
      {open && <QuestionDetailModal data={data} onClose={() => setOpen(false)} />}
    </>
  );
}
