export type CategoryAccent = {
  badge: string;
  card: string;
  avatar: string;
};

const categoryAccentMap: Record<string, CategoryAccent> = {
  TWK: {
    badge: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    card: 'hover:border-rose-300 hover:bg-rose-50/50',
    avatar: 'bg-rose-100 text-rose-700',
  },
  TIU: {
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
    card: 'hover:border-indigo-300 hover:bg-indigo-50/50',
    avatar: 'bg-indigo-100 text-indigo-700',
  },
  TKP: {
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    card: 'hover:border-emerald-300 hover:bg-emerald-50/50',
    avatar: 'bg-emerald-100 text-emerald-700',
  },
};

const categoryAccentFallback: CategoryAccent = {
  badge: 'bg-slate-50 text-slate-700 ring-slate-600/20',
  card: 'hover:border-slate-300 hover:bg-slate-50/50',
  avatar: 'bg-slate-100 text-slate-700',
};

export function getCategoryAccent(code: string): CategoryAccent {
  return categoryAccentMap[code] ?? categoryAccentFallback;
}

type CategoryBadgeProps = {
  code: string;
  label?: string;
};

export default function CategoryBadge({ code, label }: CategoryBadgeProps) {
  const accent = getCategoryAccent(code);

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ring-1 ring-inset ${accent.badge}`}
    >
      {label ?? code}
    </span>
  );
}