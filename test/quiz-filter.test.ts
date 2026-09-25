import { groupBySubcategory } from '@/lib/quiz/filter';

describe('groupBySubcategory', () => {
  it('groups by category and case-insensitive subcategory', () => {
    const groups = groupBySubcategory([
      { categoryCode: 'TIU', subcategory: 'Verbal' },
      { categoryCode: 'tiu', subcategory: 'verbal' },
      { categoryCode: 'TIU', subcategory: 'Numerik' },
      { categoryCode: 'TWK', subcategory: 'Nasionalisme' },
    ]);

    expect(groups).toEqual([
      { categoryCode: 'TWK', subcategory: 'Nasionalisme', questionCount: 1 },
      { categoryCode: 'TIU', subcategory: 'Numerik', questionCount: 1 },
      { categoryCode: 'TIU', subcategory: 'Verbal', questionCount: 2 },
    ]);
  });

  it('skips rows without category or subcategory', () => {
    const groups = groupBySubcategory([
      { categoryCode: null, subcategory: 'Verbal' },
      { categoryCode: 'TIU', subcategory: null },
      { categoryCode: 'TIU', subcategory: '  ' },
      { categoryCode: 'TIU', subcategory: 'Figural' },
    ]);

    expect(groups).toEqual([{ categoryCode: 'TIU', subcategory: 'Figural', questionCount: 1 }]);
  });

  it('never mixes categories', () => {
    const groups = groupBySubcategory([
      { categoryCode: 'TWK', subcategory: 'Umum' },
      { categoryCode: 'TIU', subcategory: 'Umum' },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].categoryCode).toBe('TWK');
    expect(groups[1].categoryCode).toBe('TIU');
  });
});
