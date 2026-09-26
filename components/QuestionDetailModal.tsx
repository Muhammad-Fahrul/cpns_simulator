'use client';

import Image from 'next/image';
import { useEffect } from 'react';

export type DetailOption = {
  id: string;
  label: string | null;
  teks: string | null;
  image_url: string | null;
  is_kunci_jawaban?: boolean | null;
  skor?: number | null;
};

export type DetailData = {
  pertanyaan: string | null;
  subcategory: string | null;
  categoryCode: string | null;
  status: string | null;
  pembahasan: string | null;
  image_url: string | null;
  image_alt_text: string | null;
  kunciLabel?: string | null;
  options: DetailOption[];
};

export default function QuestionDetailModal({
  data,
  onClose,
}: {
  data: DetailData;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detail soal"
        onClick={(event) => event.stopPropagation()}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-ink-muted">
              {data.categoryCode ?? 'Kategori'}
              {data.subcategory ? `, ${data.subcategory}` : ''}
              {data.status ? `, ${data.status}` : ''}
            </p>
            <h2 className="mt-1 text-[18px] font-bold leading-snug text-ink">
              {data.pertanyaan ?? '(tanpa teks)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail soal"
            className="shrink-0 rounded-full border border-ink px-3 py-1 text-sm font-medium text-ink hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>

        {data.image_url && (
          <figure className="mt-4 overflow-hidden rounded-xl border border-slate-200">
            <div className="relative aspect-video w-full bg-slate-100">
              <Image
                src={data.image_url}
                alt={data.image_alt_text ?? 'Gambar soal'}
                fill
                sizes="(min-width: 768px) 640px, 100vw"
                className="object-contain"
              />
            </div>
          </figure>
        )}

        <div className="mt-4 space-y-2">
          {data.options.map((option) => (
            <div key={option.id} className="rounded-xl border border-slate-200 p-3 text-sm">
              <p className="font-semibold text-ink">{option.label}.</p>
              {option.image_url && (
                <span className="relative my-2 block aspect-video w-full overflow-hidden rounded-md bg-slate-100">
                  <Image
                    src={option.image_url}
                    alt={`Gambar opsi ${option.label ?? ''}`}
                    fill
                    sizes="(min-width: 768px) 600px, 100vw"
                    className="object-contain"
                  />
                </span>
              )}
              {option.teks && <p className="text-ink-muted">{option.teks}</p>}
            </div>
          ))}
        </div>

        {data.kunciLabel && (
          <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-ink">
            Kunci jawaban: <strong>{data.kunciLabel}</strong>
          </p>
        )}

        {data.pembahasan && (
          <p className="mt-4 border-t border-slate-100 pt-4 text-sm text-ink-muted">
            <strong className="text-ink">Pembahasan:</strong> {data.pembahasan}
          </p>
        )}
      </div>
    </div>
  );
}
