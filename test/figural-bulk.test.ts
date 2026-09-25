import {
  mimeFromFileName,
  validateFiguralBulkRows,
  validateFiguralCsvText,
} from '@/lib/contributor/figural-bulk';

const CATEGORY_IDS: Record<string, string> = {
  TIU: '22222222-2222-2222-2222-222222222222',
};

function resolve(type: string): string {
  const id = CATEGORY_IDS[type];
  if (!id) throw new Error('invalid type');
  return id;
}

const HEADERS = [
  'type',
  'subcategory',
  'pertanyaan',
  'tingkatKesulitan',
  'kunciJawaban',
  'option_A',
  'option_B',
  'option_C',
  'option_D',
  'option_E',
  'stimulus_file',
  'opsi_A_file',
  'opsi_B_file',
  'opsi_C_file',
  'opsi_D_file',
  'opsi_E_file',
];

const VALID_ROW = [
  'TIU',
  'Figural',
  'Manakah yang berbeda?',
  'sedang',
  'C',
  'Pola A',
  'Pola B',
  'Pola C',
  'Pola D',
  'Pola E',
  'stimulus-1.png',
  'a-1.png',
  'b-1.png',
  'c-1.png',
  'd-1.png',
  'e-1.png',
];

const ZIP_NAMES = new Set([
  'stimulus-1.png',
  'a-1.png',
  'b-1.png',
  'c-1.png',
  'd-1.png',
  'e-1.png',
]);

describe('figural bulk matching', () => {
  it('accepts a complete figural row with file refs', () => {
    const results = validateFiguralBulkRows(HEADERS, [VALID_ROW], resolve, ZIP_NAMES);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(true);
    if (results[0].ok) {
      expect(results[0].files).toEqual({
        stimulus: 'stimulus-1.png',
        A: 'a-1.png',
        B: 'b-1.png',
        C: 'c-1.png',
        D: 'd-1.png',
        E: 'e-1.png',
      });
      expect(results[0].data.pertanyaan).toBe('Manakah yang berbeda?');
    }
  });

  it('names the exact ZIP file that is missing', () => {
    const zipNames = new Set([...ZIP_NAMES].filter((name) => name !== 'c-1.png'));
    const results = validateFiguralBulkRows(HEADERS, [VALID_ROW], resolve, zipNames);
    expect(results[0].ok).toBe(false);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/c-1\.png/);
    }
  });

  it('rejects empty file columns', () => {
    const row = [...VALID_ROW];
    row[HEADERS.indexOf('opsi_D_file')] = '';
    const results = validateFiguralBulkRows(HEADERS, [row], resolve, ZIP_NAMES);
    expect(results[0].ok).toBe(false);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/opsi_D_file/);
    }
  });

  it('rejects non-figural rows with a pointer to text bulk', () => {
    const row = [...VALID_ROW];
    row[HEADERS.indexOf('subcategory')] = 'Verbal';
    const results = validateFiguralBulkRows(HEADERS, [row], resolve, ZIP_NAMES);
    expect(results[0].ok).toBe(false);
    if (!results[0].ok) {
      expect(results[0].error).toMatch(/bulk CSV teks/);
    }
  });

  it('surfaces zod text errors before file matching', () => {
    const row = [...VALID_ROW];
    row[HEADERS.indexOf('kunciJawaban')] = 'Z';
    const results = validateFiguralBulkRows(HEADERS, [row], resolve, ZIP_NAMES);
    expect(results[0].ok).toBe(false);
  });

  it('rejects more than 100 rows', () => {
    const text = [HEADERS.join(','), ...Array.from({ length: 101 }, () => VALID_ROW.join(','))].join(
      '\n',
    );
    const { results } = validateFiguralCsvText(text, resolve, ZIP_NAMES);
    expect(results).toHaveLength(1);
    expect(results[0].ok).toBe(false);
  });

  it('maps file extensions to mime types', () => {
    expect(mimeFromFileName('a.PNG')).toBe('image/png');
    expect(mimeFromFileName('b.jpg')).toBe('image/jpeg');
    expect(mimeFromFileName('c.jpeg')).toBe('image/jpeg');
    expect(mimeFromFileName('d.webp')).toBe('image/webp');
    expect(mimeFromFileName('e.pdf')).toBe('application/octet-stream');
  });
});
