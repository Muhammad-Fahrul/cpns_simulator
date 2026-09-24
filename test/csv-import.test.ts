import { parseCsv, validateBulkRows, validateCsvText } from '@/lib/contributor/csv-import';

const CATEGORY_IDS: Record<string, string> = {
  TWK: '11111111-1111-1111-1111-111111111111',
  TIU: '22222222-2222-2222-2222-222222222222',
  TKP: '33333333-3333-3333-3333-333333333333',
};

function resolve(type: string): string {
  const id = CATEGORY_IDS[type];
  if (!id) throw new Error('invalid type');
  return id;
}

describe('csv bulk import parser', () => {
  it('parses quoted commas correctly', () => {
    const { headers, rows } = parseCsv('type,pertanyaan\nTWK,"a, b, c"');
    expect(headers).toEqual(['type', 'pertanyaan']);
    expect(rows).toEqual([['TWK', 'a, b, c']]);
  });

  it('accepts a valid TWK row', () => {
    const text = [
      'type,subcategory,pertanyaan,tingkatKesulitan,kunciJawaban,option_A,option_B,option_C,option_D,option_E',
      'TWK,Nasionalisme,Apa ibu kota Indonesia?,mudah,C,Surabaya,Bandung,Jakarta,Medan,Denpasar',
    ].join('\n');
    const { results } = validateCsvText(text, resolve);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(true);
  });

  it('rejects TKP with identical scores', () => {
    const text = [
      'type,subcategory,pertanyaan,option_A,indikator_A,skor_A,option_B,indikator_B,skor_B,option_C,indikator_C,skor_C,option_D,indikator_D,skor_D,option_E,indikator_E,skor_E',
      'TKP,Pelayanan Publik,Skenario?,R1,netral,3,R2,netral,3,R3,netral,3,R4,netral,3,R5,netral,3',
    ].join('\n');
    const { results } = validateCsvText(text, resolve);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(false);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/Skor TKP tidak boleh semuanya sama/);
    }
  });

  it('rejects figural rows with a dedicated message', () => {
    const headers = ['type', 'subcategory', 'pertanyaan'];
    const rows = [['TIU', 'Figural', 'Soal gambar?']];
    const results = validateBulkRows(headers, rows, resolve);
    expect(results[0].ok).toBe(false);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/Figural/);
    }
  });

  it('rejects more than 100 rows', () => {
    const header = 'type,subcategory,pertanyaan';
    const body = Array.from({ length: 101 }, (_, i) => `TWK,Umum,Soal ${i}`).join('\n');
    const { results } = validateCsvText(`${header}\n${body}`, resolve);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(false);
  });

  it('flags invalid type per row without throwing', () => {
    const headers = ['type', 'subcategory', 'pertanyaan'];
    const rows = [['XXX', 'Umum', 'Soal?']];
    const results = validateBulkRows(headers, rows, resolve);
    expect(results[0].ok).toBe(false);
  });
});
