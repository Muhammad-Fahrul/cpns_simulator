import { z } from 'zod';

export const optionLabels = ['A', 'B', 'C', 'D', 'E'] as const;
export const questionTypes = ['TWK', 'TIU', 'TKP'] as const;
export const difficultyLevels = ['mudah', 'sedang', 'sulit'] as const;
export const qualityIndicators = ['terburuk', 'buruk', 'netral', 'baik', 'terbaik'] as const;

const requiredText = (label: string, max = 2500) =>
  z.string().trim().min(1, `${label} wajib diisi`).max(max, `${label} terlalu panjang`);

const optionalText = (max = 5000) =>
  z.string().trim().max(max, 'Teks terlalu panjang').optional().or(z.literal(''));

// Teks opsi: opsional di schema; kewajiban per tipe ditegakkan superRefine
// di bawah (hanya Figural yang boleh kosong — lihat migrasi 029).
const optionalOptionText = () =>
  z.string().trim().max(1000, 'Teks terlalu panjang').optional().or(z.literal(''));

const baseSchema = z.object({
  type: z.enum(questionTypes),
  categoryId: requiredText('Kategori', 128),
  subcategory: requiredText('Subkategori', 100),
  pertanyaan: requiredText('Pertanyaan'),
  konteks: optionalText(),
  pembahasan: optionalText(),
});

const objectiveOptions = z.object(
  Object.fromEntries(
    optionLabels.map((label) => [`option_${label}`, optionalOptionText()]),
  ) as Record<string, z.ZodTypeAny>,
);

export const objectiveQuestionSchema = baseSchema
  .extend({
    type: z.enum(['TWK', 'TIU']),
    tingkatKesulitan: z.enum(difficultyLevels),
    referensi: optionalText(500),
    imageAltText: optionalText(500),
    kunciJawaban: z.enum(optionLabels),
    ...objectiveOptions.shape,
  })
  .superRefine((value, context) => {
    const isFigural =
      value.type === 'TIU' && value.subcategory.trim().toLowerCase() === 'figural';
    if (isFigural) return;
    const fields = value as Record<string, unknown>;
    for (const label of optionLabels) {
      if (!fields[`option_${label}`]) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [`option_${label}`],
          message: `Opsi ${label} wajib diisi`,
        });
      }
    }
  });

const tkpOptions = z.object(
  Object.fromEntries(
    optionLabels.flatMap((label) => [
      [`option_${label}`, requiredText(`Respons ${label}`, 1000)],
      [`indikator_${label}`, z.enum(qualityIndicators)],
      [`skor_${label}`, z.coerce.number().int().min(1).max(5)],
    ]),
  ) as Record<string, z.ZodTypeAny>,
);

export const tkpQuestionSchema = baseSchema.extend({
  type: z.literal('TKP'),
  konteksKompetensi: optionalText(2000),
  ...tkpOptions.shape,
}).superRefine((value, context) => {
  const scores = optionLabels.map((label) => value[`skor_${label}` as keyof typeof value]);
  if (new Set(scores).size === 1) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['skor_A'],
      message: 'Skor TKP tidak boleh semuanya sama',
    });
  }
});

export const questionSubmissionSchema = z.discriminatedUnion('type', [
  objectiveQuestionSchema,
  tkpQuestionSchema,
]);

export type QuestionSubmission = z.infer<typeof questionSubmissionSchema>;
