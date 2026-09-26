import Link from 'next/link';

export default function TabLink({
  basePath,
  param,
  value,
  label,
  active,
  preserve,
}: {
  basePath: string;
  param: string;
  value: string;
  label: string;
  active: boolean;
  preserve?: Record<string, string | undefined>;
}) {
  const params = new URLSearchParams();
  if (preserve) {
    for (const [key, val] of Object.entries(preserve)) {
      if (val) params.set(key, val);
    }
  }
  params.set(param, value);
  const href = `${basePath}?${params.toString()}`;

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
        active ? 'bg-ink text-white' : 'border border-ink bg-white text-ink hover:bg-slate-100'
      }`}
    >
      {label}
    </Link>
  );
}
