// Shared color classes for TKP option scores (1-5).
//
// Both admin review surfaces (the dashboard pending queue and the per-contributor
// review page) color-code TKP options by score. Keep the mapping in one place so
// the two pages cannot drift apart.

export const scoreClasses: Record<number, string> = {
  1: 'border-red-200 bg-red-50 text-red-800',
  2: 'border-orange-200 bg-orange-50 text-orange-800',
  3: 'border-yellow-200 bg-yellow-50 text-yellow-800',
  4: 'border-lime-200 bg-lime-50 text-lime-800',
  5: 'border-green-200 bg-green-100 text-green-900',
};

export const scoreClassDefault = 'border-slate-200 bg-slate-50 text-slate-700';

export const kunciClass = 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500';

export function tkpScoreClass(skor: number | null | undefined): string {
  return (skor == null ? undefined : scoreClasses[skor]) ?? scoreClassDefault;
}
