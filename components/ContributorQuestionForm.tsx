'use client';

import { useState } from 'react';

import { submitContributorQuestion } from '@/app/actions';
import {
  difficultyLevels,
  optionLabels,
  qualityIndicators,
  questionSubmissionSchema,
  questionTypes,
} from '@/lib/contributor/question-schema';

type Category = { id: string; code: string; name: string };

type Props = {
  categories: Category[];
};

export default function ContributorQuestionForm({ categories }: Props) {
  const [type, setType] = useState<(typeof questionTypes)[number]>('TWK');
  const [subcategory, setSubcategory] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedCategory = categories.find((category) => category.code === type);
  const isTiuFigural = type === 'TIU' && subcategory.toLowerCase() === 'figural';

  function validate(form: HTMLFormElement) {
    const data = new FormData(form);
    const values: Record<string, string> = {};
    data.forEach((value, key) => {
      if (typeof value === 'string') values[key] = value;
    });
    values.type = type;
    values.categoryId = selectedCategory?.id ?? '';

    const result = questionSubmissionSchema.safeParse(values);
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? 'Form belum valid.');
      return false;
    }

    if (isTiuFigural) {
      const image = data.get('image');
      if (!(image instanceof File) || image.size === 0) {
        setErrorMessage('Gambar stimulus wajib diunggah untuk soal Figural.');
        return false;
      }
      const missingOption = optionLabels.find((label) => {
        const optionImage = data.get(`option_image_${label}`);
        return !(optionImage instanceof File) || optionImage.size === 0;
      });
      if (missingOption) {
        setErrorMessage(
          `Gambar opsi ${missingOption} wajib diunggah untuk soal Figural (1 stimulus + 5 opsi).`,
        );
        return false;
      }
    }

    setErrorMessage(null);
    return true;
  }

  return (
    <form
      action={submitContributorQuestion}
      encType="multipart/form-data"
      onSubmit={(event) => {
        if (!validate(event.currentTarget)) event.preventDefault();
      }}
      className="mt-8 space-y-5"
    >
      <input type="hidden" name="category_id" value={selectedCategory?.id ?? ''} />
      <input type="hidden" name="question_type" value={type} />
      <label className="block">
        <span className="text-sm font-medium">Tipe soal</span>
        <select
          name="type_selector"
          value={type}
          onChange={(event) => {
            setType(event.target.value as (typeof questionTypes)[number]);
            setSubcategory('');
          }}
          className="mt-1 w-full rounded-lg border p-3"
        >
          {questionTypes.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="text-sm font-medium">Subkategori</span>
        <input
          required
          name="subcategory"
          value={subcategory}
          onChange={(event) => setSubcategory(event.target.value)}
          placeholder={type === 'TKP' ? 'Contoh: Pelayanan Publik' : 'Contoh: Verbal / Figural'}
          className="mt-1 w-full rounded-lg border p-3"
        />
      </label>
      {type !== 'TKP' && (
        <label className="block">
          <span className="text-sm font-medium">Tingkat kesulitan</span>
          <select required name="tingkatKesulitan" defaultValue="" className="mt-1 w-full rounded-lg border p-3">
            <option value="" disabled>Pilih tingkat</option>
            {difficultyLevels.map((level) => <option key={level}>{level}</option>)}
          </select>
        </label>
      )}
      <label className="block">
        <span className="text-sm font-medium">{type === 'TKP' ? 'Skenario pertanyaan' : 'Pertanyaan'}</span>
        <textarea required name="pertanyaan" rows={4} className="mt-1 w-full rounded-lg border p-3" />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Konteks (opsional)</span>
        <textarea name="konteks" rows={3} className="mt-1 w-full rounded-lg border p-3" />
      </label>
      {type === 'TWK' && (
        <label className="block">
          <span className="text-sm font-medium">Referensi (opsional)</span>
          <input name="referensi" placeholder="Contoh: UUD 1945 Pasal 28A" className="mt-1 w-full rounded-lg border p-3" />
        </label>
      )}
      {type === 'TIU' && (
        <>
          <label className="block">
            <span className="text-sm font-medium">Gambar stimulus {isTiuFigural ? '(wajib)' : '(opsional)'}</span>
            <input name="image" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 w-full rounded-lg border p-3" />
          </label>
          {isTiuFigural && (
            <fieldset className="rounded-lg border p-4">
              <legend className="px-2 text-sm font-medium">Gambar tiap opsi (wajib)</legend>
              <div className="space-y-3">
                {optionLabels.map((label) => (
                  <label key={label} className="block">
                    <span className="text-sm font-medium">Gambar opsi {label}</span>
                    <input name={`option_image_${label}`} type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 w-full rounded-lg border p-3" />
                  </label>
                ))}
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Soal Figural wajib 1 gambar stimulus + 5 gambar opsi. Teks opsi tetap wajib diisi
                sebagai label.
              </p>
            </fieldset>
          )}
          <label className="block">
            <span className="text-sm font-medium">Alt text gambar</span>
            <input name="imageAltText" className="mt-1 w-full rounded-lg border p-3" />
          </label>
        </>
      )}
      {type === 'TKP' ? (
        <>
          {optionLabels.map((label) => (
            <fieldset key={label} className="rounded-lg border p-4">
              <legend className="px-2 font-semibold">Respons {label}</legend>
              <input required name={`option_${label}`} placeholder={`Teks respons ${label}`} className="w-full rounded-lg border p-3" />
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select name={`indikator_${label}`} defaultValue="netral" className="rounded-lg border p-3">
                  {qualityIndicators.map((indicator) => <option key={indicator}>{indicator}</option>)}
                </select>
                <select name={`skor_${label}`} defaultValue="" required className="rounded-lg border p-3">
                  <option value="" disabled>Skor 1-5</option>
                  {[1, 2, 3, 4, 5].map((score) => <option key={score}>{score}</option>)}
                </select>
              </div>
            </fieldset>
          ))}
          <label className="block">
            <span className="text-sm font-medium">Konteks kompetensi (opsional)</span>
            <textarea name="konteksKompetensi" rows={3} className="mt-1 w-full rounded-lg border p-3" />
          </label>
        </>
      ) : (
        <>
          {optionLabels.map((label) => (
            <label key={label} className="block">
              <span className="text-sm font-medium">
                Pilihan {label} {isTiuFigural ? '(opsional)' : ''}
              </span>
              <input required={!isTiuFigural} name={`option_${label}`} className="mt-1 w-full rounded-lg border p-3" />
            </label>
          ))}
          <fieldset>
            <legend className="text-sm font-medium">Kunci jawaban</legend>
            <div className="mt-2 flex gap-4">
              {optionLabels.map((label) => (
                <label key={label} className="flex items-center gap-2">
                  <input required type="radio" name="kunciJawaban" value={label} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}
      <label className="block">
        <span className="text-sm font-medium">Pembahasan (opsional)</span>
        <textarea name="pembahasan" rows={4} className="mt-1 w-full rounded-lg border p-3" />
      </label>
      {errorMessage && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
      <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Soal disimpan sebagai <strong>draft</strong> dulu. Setelah itu pilih soal di daftar soal untuk
        diajukan ke review superuser.
      </p>
      <button type="submit" className="w-full rounded-full bg-ink px-5 py-3 font-medium text-white">
        Simpan sebagai draft
      </button>
    </form>
  );
}
