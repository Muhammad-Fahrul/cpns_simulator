'use client';

import JSZip from 'jszip';
import { useEffect, useMemo, useState } from 'react';

import { importFiguralBulk } from '@/app/actions';
import { MAX_BULK_IMPORT_ROWS } from '@/lib/contributor/csv-import';
import {
  FIGURAL_FILE_SLOTS,
  MAX_FIGURAL_ZIP_BYTES,
  mimeFromFileName,
  validateFiguralCsvText,
  type FiguralBulkRowResult,
  type FiguralFileSlot,
} from '@/lib/contributor/figural-bulk';

type Category = { id: string; code: string; name: string };

type Props = {
  categories: Category[];
};

export default function FiguralBulkImportForm({ categories }: Props) {
  const [csvText, setCsvText] = useState<string>('');
  const [csvName, setCsvName] = useState<string>('');
  const [zipEntries, setZipEntries] = useState<Map<string, JSZip.JSZipObject>>(new Map());
  const [zipName, setZipName] = useState<string>('');
  const [thumbnails, setThumbnails] = useState<Map<string, string>>(new Map());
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

  const zipNames = useMemo(() => new Set(zipEntries.keys()), [zipEntries]);

  const results: FiguralBulkRowResult[] = useMemo(() => {
    if (!csvText) return [];
    return validateFiguralCsvText(csvText, (type) => {
      const id = categoryByCode.get(type.toUpperCase());
      if (!id) throw new Error('invalid type');
      return id;
    }, zipNames).results;
  }, [csvText, categoryByCode, zipNames]);

  const validResults = useMemo(() => results.filter((r) => r.ok), [results]);

  // Thumbnail preview: buat object URL untuk file ZIP yang dipakai baris valid.
  useEffect(() => {
    let cancelled = false;
    const urls = new Map<string, string>();

    async function build() {
      for (const result of validResults) {
        if (!result.ok) continue;
        for (const slot of FIGURAL_FILE_SLOTS) {
          const fileName = result.files[slot];
          const key = `${result.index}:${slot}`;
          const entry = zipEntries.get(fileName);
          if (!entry) continue;
          try {
            const blob = await entry.async('blob');
            if (cancelled) return;
            const typed = new Blob([blob], { type: mimeFromFileName(fileName) });
            urls.set(key, URL.createObjectURL(typed));
          } catch {
            // Abaikan file yang gagal dibaca; validasi server yang menentukan.
          }
        }
      }
      if (!cancelled) setThumbnails(new Map(urls));
    }

    build();
    return () => {
      cancelled = true;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zipEntries, csvText]);

  async function handleCsv(file: File | undefined) {
    setImportReport(null);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage('File CSV terlalu besar (maksimal 2 MB).');
      return;
    }
    setCsvName(file.name);
    setCsvText(await file.text());
    setErrorMessage(null);
  }

  async function handleZip(file: File | undefined) {
    setImportReport(null);
    if (!file) return;
    if (file.size > MAX_FIGURAL_ZIP_BYTES) {
      setErrorMessage('File ZIP terlalu besar (maksimal 50 MB).');
      return;
    }
    try {
      const zip = await JSZip.loadAsync(file);
      const entries = new Map<string, JSZip.JSZipObject>();
      zip.forEach((relativePath, entry) => {
        if (!entry.dir) entries.set(relativePath.split('/').pop() ?? relativePath, entry);
      });
      setZipEntries(entries);
      setZipName(file.name);
      setErrorMessage(null);
    } catch {
      setErrorMessage('File ZIP tidak dapat dibaca.');
    }
  }

  async function handleImport() {
    if (validResults.length === 0) {
      setErrorMessage('Tidak ada baris valid untuk diimpor.');
      return;
    }
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const formData = new FormData();
      const items = [];
      for (const result of validResults) {
        if (!result.ok) continue;
        items.push({ ...result.data, files: result.files });
        for (const slot of FIGURAL_FILE_SLOTS as FiguralFileSlot[]) {
          const fileName = result.files[slot];
          const entry = zipEntries.get(fileName);
          if (!entry) throw new Error(`File ${fileName} hilang dari ZIP.`);
          const blob = await entry.async('blob');
          formData.append(
            `img_${result.index}_${slot}`,
            new File([blob], fileName, { type: mimeFromFileName(fileName) }),
          );
        }
      }
      formData.append('items', JSON.stringify(items));
      const report = await importFiguralBulk(formData);
      setImportReport({ imported: report.imported, failed: report.failed });
      if (report.failed.length === 0) {
        setCsvText('');
        setCsvName('');
        setZipEntries(new Map());
        setZipName('');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Gagal mengimpor soal Figural.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mt-8 space-y-5">
      <div className="flex flex-wrap gap-2 text-sm">
        <a href="/templates/import-figural.csv" download className="rounded-full border border-ink px-4 py-2 hover:bg-slate-50">
          Template Figural (CSV)
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium">File CSV (maks 100 baris)</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => handleCsv(event.target.files?.[0])}
            className="mt-1 w-full rounded-lg border p-3"
          />
          {csvName && <span className="mt-1 block text-xs text-slate-500">{csvName}</span>}
        </label>
        <label className="block">
          <span className="text-sm font-medium">File ZIP gambar (maks 50 MB)</span>
          <input
            type="file"
            accept=".zip,application/zip"
            onChange={(event) => handleZip(event.target.files?.[0])}
            className="mt-1 w-full rounded-lg border p-3"
          />
          {zipName && (
            <span className="mt-1 block text-xs text-slate-500">
              {zipName} ({zipEntries.size} file)
            </span>
          )}
        </label>
      </div>

      {results.length > 0 && (
        <div className="space-y-3">
          {results.map((result) =>
            result.ok ? (
              <div key={result.index} className="rounded-lg border border-emerald-200 p-3">
                <p className="text-sm font-semibold text-slate-900">
                  Baris {result.index}: <span className="text-emerald-700">Valid</span> —{' '}
                  {result.data.pertanyaan.slice(0, 80)}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {FIGURAL_FILE_SLOTS.map((slot) => {
                    const url = thumbnails.get(`${result.index}:${slot}`);
                    return (
                      <figure key={slot} className="text-center">
                        {url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={url}
                            alt={`${slot} baris ${result.index}`}
                            className="aspect-square w-full rounded-md border border-slate-200 bg-slate-100 object-contain"
                          />
                        ) : (
                          <span className="flex aspect-square w-full items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-xs text-slate-400">
                            ?
                          </span>
                        )}
                        <figcaption className="mt-1 truncate text-xs text-slate-600">
                          {slot}: {result.files[slot]}
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p key={result.index} className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {result.error}
              </p>
            ),
          )}
        </div>
      )}

      {importReport && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          Berhasil mengimpor {importReport.imported} soal Figural sebagai draft.
          {importReport.failed.length > 0 && (
            <span className="text-red-700">
              {' '}
              {importReport.failed.length} gagal:{' '}
              {importReport.failed.map((f) => `baris ${f.index} (${f.error})`).join('; ')}
            </span>
          )}
        </p>
      )}

      {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}

      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Nama file di CSV harus sama persis dengan nama file di dalam ZIP. Hasil tersimpan sebagai{' '}
        <strong>draft</strong>, lalu diajukan via alur review biasa (guard 027 memastikan 6 gambar
        lengkap saat pengajuan).
      </p>

      <button
        type="button"
        onClick={handleImport}
        disabled={validResults.length === 0 || isSubmitting || validResults.length > MAX_BULK_IMPORT_ROWS}
        className="w-full rounded-full bg-ink px-5 py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSubmitting ? 'Mengimpor...' : `Impor ${validResults.length} soal Figural sebagai draft`}
      </button>
    </div>
  );
}
