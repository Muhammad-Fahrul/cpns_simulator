'use client';

import { useState } from 'react';

type Props = {
  total: number;
  currentIndex: number;
  isAnswered: (index: number) => boolean;
  onJump: (index: number) => void;
  caption: string;
};

function defaultOpen(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 1024;
}

export default function QuestionMap({ total, currentIndex, isAnswered, onJump, caption }: Props) {
  const [open, setOpen] = useState<boolean>(defaultOpen);

  if (total === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? 'Sembunyikan peta soal' : 'Tampilkan peta soal'}
        className="flex w-full items-center justify-between gap-2 text-sm font-bold text-ink"
      >
        <span>Peta soal</span>
        <span aria-hidden className={`transition-transform ${open ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      {open && (
        <>
          <div className="mt-3 grid max-h-48 grid-cols-5 gap-2 overflow-y-auto p-1 sm:grid-cols-8 lg:grid-cols-4">
            {Array.from({ length: total }, (_, index) => {
              const answered = isAnswered(index);
              const current = index === currentIndex;
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onJump(index)}
                  aria-label={`Soal ${index + 1}${answered ? ', sudah dijawab' : ', belum dijawab'}`}
                  aria-current={current ? 'true' : undefined}
                  className={`rounded-lg border p-3 text-sm font-bold transition ${
                    current
                      ? 'border-accent text-accent ring-1 ring-accent'
                      : answered
                        ? 'border-ink bg-ink text-white'
                        : 'border-slate-300 bg-white text-ink-muted hover:border-ink'
                  }`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-muted">{caption}</p>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-ink-muted">
            <span className="flex items-center gap-1">
              <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-ink" /> Sudah dijawab
            </span>
            <span className="flex items-center gap-1">
              <span aria-hidden className="inline-block h-3 w-3 rounded-sm border border-accent" /> Posisi sekarang
            </span>
          </div>
        </>
      )}
    </div>
  );
}
