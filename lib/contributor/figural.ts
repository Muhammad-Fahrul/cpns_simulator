import { optionLabels } from '@/lib/contributor/question-schema';

export const FIGURAL_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const FIGURAL_ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export type FiguralOptionLabel = (typeof optionLabels)[number];

export function isFiguralQuestion(type: string, subcategory: string): boolean {
  return type.toUpperCase() === 'TIU' && subcategory.trim().toLowerCase() === 'figural';
}

export function figuralStoragePath(userId: string, questionId: string, name: 'stimulus' | FiguralOptionLabel, extension: string): string {
  return `${userId}/${questionId}/${name}.${extension}`;
}

export function validateFiguralImage(file: unknown, label: string): File {
  if (!(file instanceof File) || file.size === 0) {
    throw new Error(`Gambar ${label} wajib diunggah untuk soal Figural.`);
  }
  if (
    file.size > FIGURAL_MAX_IMAGE_BYTES ||
    !(FIGURAL_ALLOWED_MIME_TYPES as readonly string[]).includes(file.type)
  ) {
    throw new Error(`Gambar ${label} harus PNG, JPEG, atau WebP dengan ukuran maksimal 5 MB.`);
  }
  return file;
}

export function figuralExtension(mimeType: string): string {
  return mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1] ?? 'png';
}
