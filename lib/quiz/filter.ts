export type AccessibleQuestionRow = {
  categoryCode: string | null;
  subcategory: string | null;
};

export type SubcategoryGroup = {
  categoryCode: string;
  subcategory: string;
  questionCount: number;
};

export const CATEGORY_ORDER = ['TWK', 'TIU', 'TKP'];

export function groupBySubcategory(rows: AccessibleQuestionRow[]): SubcategoryGroup[] {
  const counts = new Map<string, SubcategoryGroup>();

  for (const row of rows) {
    const categoryCode = (row.categoryCode ?? '').trim().toUpperCase();
    const subcategory = (row.subcategory ?? '').trim();
    if (!categoryCode || !subcategory) continue;

    const key = `${categoryCode}\n${subcategory.toLowerCase()}`;
    const existing = counts.get(key);
    if (existing) {
      existing.questionCount += 1;
    } else {
      counts.set(key, { categoryCode, subcategory, questionCount: 1 });
    }
  }

  return [...counts.values()].sort((a, b) => {
    const orderA = CATEGORY_ORDER.indexOf(a.categoryCode);
    const orderB = CATEGORY_ORDER.indexOf(b.categoryCode);
    if (orderA !== orderB) {
      return (orderA === -1 ? 99 : orderA) - (orderB === -1 ? 99 : orderB);
    }
    return a.subcategory.localeCompare(b.subcategory, 'id');
  });
}
