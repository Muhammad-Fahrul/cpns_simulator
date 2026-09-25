'use client';

import { useMemo, useState } from 'react';

import { importBulkQuestions } from '@/app/actions';
import {
  MAX_BULK_IMPORT_ROWS,
  MAX_CSV_BYTES,
  validateCsvText,
  type BulkRowResult,
} from '@/lib/contributor/csv-import';

type Category = { id: string; code: string; name: string };

type Props = {
  categories: Category[];
};

export default function BulkImportForm({ categories }: Props) {
  const [results, setResults] = useState<BulkRowResult[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [importReport, setImportReport] = useState<{
    imported: number;
    failed: Array<{ index: number; error: string }>;
  } | null>(null);

  const categoryByCode = useMemo(() => {
    const map = new Map<string, string>();
    categories.forEach((category) => map.set(category.code.toUpperCase(), category.id));
    return map;
  }, [categories]);

  async function handleFile(file: File | undefined) {
    setImportReport(null);
    setResults([]);
    if (!file) return;

    if (file.size > MAX_CSV_BYTES) {
      setErrorMessage('File terlalu besar (maksimal 2 MB).');
      return;
    }

    const text = await file.text();
    setFileName(file.name);
    const { results: parsed, headers } = validateCsvText(text, (type) => {
      const id = categoryByCode.get(type.toUpperCase());
      if (!id) throw new Error('invalid type');
      return id;
    });

    if (headers.length === 0) {
      setErrorMessage('File kosong atau header tidak terbaca.');
      return;
    }

    setErrorMessage(null);
    setResults(parsed);
  }

  const validResults = useMemo(() => results.filter((r) => r.ok), [results]);
  const invalidResults = useMemo(() => results.filter((r) => !r.ok), [results]);

  async function handleImport() {
    if (validResults.length === 0) {
      setErrorMessage('Tidak ada baris valid untuk diimpor.');
      return;
    }
    if (validResults.length > MAX_BULK_IMPORT_ROWS) {
      setErrorMessage(`Maksimal ${MAX_BULK_IMPORT_ROWS} soal per import.`);
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const items = validResults.flatMap((r) => (r.ok ? [r.data] : []));
      const report = await importBulkQuestions({ items });
      setImportReport({ imported: report.imported, failed: report.failed });
      if (report.failed.length === 0) {
        setResults([]);
        setFileName('');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal mengimpor soal.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap gap-2 text-sm">
        <a href="/templates/import-twk.csv" download className="rounded-full border border-ink px-4 py-2 hover:bg-slate-50">
          Template TWK
        </a>
        <a href="/templates/import-tiu.csv" download className="rounded-full border border-ink px-4 py-2 hover:bg-slate-50">
          Template TIU
        </a>
        <a href="/templates/import-tkp.csv" download className="rounded-full border border-ink px-4 py-2 hover:bg-slate-50">
          Template TKP
        </a>
      </div>

      <label className="block">
        <span className="text-sm font-medium">File CSV (maks 100 baris, 2 MB)</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(event) => handleFile(event.target.files?.[0])}
          className="mt-1 w-full rounded-lg border p-3"
        />
      </label>
      {fileName && (
        <p className="text-sm text-slate-600">
          {fileName}: {validResults.length} valid, {invalidResults.length} invalid.
        </p>
      )}

      {results.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-3 py-2">Baris</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Ringkasan</th>
              </tr>
            </thead>
            <tbody>
              {results.map((result) => (
                <tr key={result.index} className="border-t">
                  <td className="px-3 py-2">{result.index}</td>
                  <td className="px-3 py-2">
                    {result.ok ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                        Valid
                      </span>
                    ) : (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Invalid
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {result.ok ? (
                      <span className="text-slate-700">
                        {result.data.type} — {result.data.subcategory} —{' '}
                        {result.data.pertanyaan.slice(0, 80)}
                      </span>
                    ) : (
                      <span className="text-red-700">{result.error}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {importReport && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Berhasil mengimpor {importReport.imported} soal sebagai draft.
          {importReport.failed.length > 0 && (
            <span className="text-red-700">
              {' '}
              {importReport.failed.length} gagal: {importReport.failed.map((f) => `baris ${f.index} (${f.error})`).join('; ')}
            </span>
          )}{' '}
          Pilih soal di daftar soal untuk diajukan ke review.
        </p>
      )}

      {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}

      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Soal Figural (TIU) wajib lewat bulk Figural (CSV+ZIP) di bawah atau form satuan karena
        butuh 1 gambar stimulus + 5 gambar opsi. Hasil import tersimpan sebagai <strong>draft</strong>.
      </p>

      <button
        type="button"
        onClick={handleImport}
        disabled={validResults.length === 0 || isSubmitting}
        className="w-full rounded-full bg-ink px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? 'Mengimpor...' : `Impor ${validResults.length} soal valid sebagai draft`}
      </button>
    </div>
  );
}
