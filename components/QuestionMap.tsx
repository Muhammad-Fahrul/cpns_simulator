'use client';

type Props = {
  total: number;
  currentIndex: number;
  isAnswered: (index: number) => boolean;
  onJump: (index: number) => void;
};

export default function QuestionMap({ total, currentIndex, isAnswered, onJump }: Props) {
  if (total === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-bold text-ink">Peta soal</p>
      <div className="mt-3 grid max-h-48 grid-cols-5 gap-2 overflow-y-auto sm:grid-cols-8">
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
              className={`rounded-lg border px-2 py-2 text-sm font-bold transition ${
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
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-muted">
        <span className="flex items-center gap-1">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-ink" /> Sudah dijawab
        </span>
        <span className="flex items-center gap-1">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm border border-accent" /> Posisi sekarang
        </span>
      </div>
    </div>
  );
}
