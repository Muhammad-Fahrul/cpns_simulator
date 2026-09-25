import { questionSubmissionSchema } from '@/lib/contributor/question-schema';
import { parseCsv } from '@/lib/contributor/csv-import';
import { MAX_BULK_IMPORT_ROWS } from '@/lib/contributor/csv-import';

export const MAX_FIGURAL_ZIP_BYTES = 50 * 1024 * 1024;

export const FIGURAL_FILE_COLUMNS = {
  stimulus: 'stimulus_file',
  A: 'opsi_A_file',
  B: 'opsi_B_file',
  C: 'opsi_C_file',
  D: 'opsi_D_file',
  E: 'opsi_E_file',
} as const;

export type FiguralFileSlot = keyof typeof FIGURAL_FILE_COLUMNS;
export const FIGURAL_FILE_SLOTS = Object.keys(FIGURAL_FILE_COLUMNS) as FiguralFileSlot[];

export type FiguralBulkRowResult =
  | {
      index: number;
      ok: true;
      data: Record<string, string>;
      files: Record<FiguralFileSlot, string>;
    }
  | { index: number; ok: false; error: string };

function requiredFiles(raw: Record<string, string>): {
  files: Record<FiguralFileSlot, string>;
  missingColumns: string[];
} {
  const files = {} as Record<FiguralFileSlot, string>;
  const missingColumns: string[] = [];
  for (const slot of FIGURAL_FILE_SLOTS) {
    const name = (raw[FIGURAL_FILE_COLUMNS[slot]] ?? '').trim();
    files[slot] = name;
    if (!name) missingColumns.push(FIGURAL_FILE_COLUMNS[slot]);
  }
  return { files, missingColumns };
}

export function validateFiguralBulkRows(
  headers: string[],
  rows: string[][],
  resolveCategoryId: (type: string) => string,
  zipNames: Set<string>,
): FiguralBulkRowResult[] {
  return rows.map((cells, rowOffset) => {
    const index = rowOffset + 1;
    const raw: Record<string, string> = {};
    headers.forEach((header, columnIndex) => {
      if (header) raw[header] = cells[columnIndex] ?? '';
    });

    const type = String(raw.type ?? '').trim().toUpperCase();
    const subcategory = String(raw.subcategory ?? '').trim();
    if (type !== 'TIU' || subcategory.toLowerCase() !== 'figural') {
      return {
        index,
        ok: false as const,
        error: `Baris ${index}: bulk Figural khusus TIU subkategori Figural — gunakan bulk CSV teks untuk soal non-Figural.`,
      };
    }

    raw.type = type;
    try {
      raw.categoryId = resolveCategoryId(type);
    } catch {
      return { index, ok: false as const, error: `Baris ${index}: tipe soal tidak valid.` };
    }

    const parsed = questionSubmissionSchema.safeParse(raw);
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? 'Data soal tidak valid.';
      return { index, ok: false as const, error: `Baris ${index}: ${message}` };
    }

    const { files, missingColumns } = requiredFiles(raw);
    if (missingColumns.length > 0) {
      return {
        index,
        ok: false as const,
        error: `Baris ${index}: kolom file kosong (${missingColumns.join(', ')}).`,
      };
    }

    const missingInZip = FIGURAL_FILE_SLOTS.map((slot) => files[slot]).filter(
      (name) => !zipNames.has(name),
    );
    if (missingInZip.length > 0) {
      return {
        index,
        ok: false as const,
        error: `Baris ${index}: file tidak ada di ZIP (${missingInZip.join(', ')}).`,
      };
    }

    const { categoryId: _categoryId, ...textFields } = raw;
    void _categoryId;
    return { index, ok: true as const, data: textFields, files };
  });
}

export function validateFiguralCsvText(
  text: string,
  resolveCategoryId: (type: string) => string,
  zipNames: Set<string>,
): { headers: string[]; results: FiguralBulkRowResult[] } {
  const { headers, rows } = parseCsv(text);
  if (headers.length === 0 || rows.length === 0) {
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
  return { headers, results: validateFiguralBulkRows(headers, rows, resolveCategoryId, zipNames) };
}

const EXTENSION_TO_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export function mimeFromFileName(name: string): string {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TO_MIME[extension] ?? 'application/octet-stream';
}
