'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export default function FilterSelect({
  name,
  label,
  value,
  options,
  onSelect,
}: {
  name: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  /** Bila diisi, seleksi ditangani lokal (tanpa ubah URL). */
  onSelect?: (value: string) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function handleChange(nextValue: string) {
    if (onSelect) {
      onSelect(nextValue);
      return;
    }
    const params = new URLSearchParams(searchParams.toString());
    if (nextValue) {
      params.set(name, nextValue);
    } else {
      params.delete(name);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname);
  }

  return (
    <label className="flex items-center gap-2 text-sm text-ink-muted">
      <span className="font-medium">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        className="rounded-full border border-ink bg-white px-3 py-1.5 text-sm font-medium text-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
