import {
  questionSubmissionSchema,
  type QuestionSubmission,
} from '@/lib/contributor/question-schema';

export const MAX_BULK_IMPORT_ROWS = 100;
export const MAX_CSV_BYTES = 2 * 1024 * 1024;

export type BulkRowResult =
  | { index: number; ok: true; data: QuestionSubmission }
  | { index: number; ok: false; error: string };

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

export function parseCsv(text: string): { headers: string[]; rows: string[][] } {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map(parseCsvLine);
  return { headers, rows };
}

const FIGURAL_MESSAGE =
  'Soal Figural wajib lewat bulk Figural (CSV+ZIP) di bawah atau form satuan (butuh 1 gambar stimulus + 5 gambar opsi).';

export function validateBulkRows(
  headers: string[],
  rows: string[][],
  resolveCategoryId: (type: string) => string,
): BulkRowResult[] {
  return rows.map((cells, rowOffset) => {
    const index = rowOffset + 1;
    const raw: Record<string, string> = {};
    headers.forEach((header, columnIndex) => {
      if (header) raw[header] = cells[columnIndex] ?? '';
    });

    const type = String(raw.type ?? '').trim().toUpperCase();
    if (type === 'TIU' && String(raw.subcategory ?? '').trim().toLowerCase() === 'figural') {
      return { index, ok: false as const, error: `Baris ${index}: ${FIGURAL_MESSAGE}` };
    }

    raw.type = type;
    try {
      raw.categoryId = resolveCategoryId(type);
    } catch {
      return { index, ok: false as const, error: `Baris ${index}: tipe soal tidak valid (isi TWK/TIU/TKP).` };
    }

    const parsed = questionSubmissionSchema.safeParse(raw);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Data soal tidak valid.';
      return { index, ok: false as const, error: `Baris ${index}: ${message}` };
    }

    return { index, ok: true as const, data: parsed.data };
  });
}

export function validateCsvText(
  text: string,
  resolveCategoryId: (type: string) => string,
): { headers: string[]; results: BulkRowResult[] } {
  const { headers, rows } = parseCsv(text);
  if (headers.length === 0) {
    return { headers, results: [] };
  }
  if (rows.length === 0) {
    return { headers, results: [] };
  }
  if (rows.length > MAX_BULK_IMPORT_ROWS) {
    return {
      headers,
      results: [
        {
          index: 0,
          ok: false,
          error: `Maksimal ${MAX_BULK_IMPORT_ROWS} soal per import (file berisi ${rows.length}).`,
        },
      ],
    };
  }
  return { headers, results: validateBulkRows(headers, rows, resolveCategoryId) };
}
