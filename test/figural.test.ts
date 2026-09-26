import {
  figuralExtension,
  figuralStoragePath,
  isFiguralQuestion,
  validateFiguralImage,
} from '@/lib/contributor/figural';

function makeFile(size: number, type: string): File {
  return new File([new Uint8Array(size)], 'gambar.png', { type });
}

describe('figural helpers', () => {
  it('detects figural questions case-insensitively, TIU only', () => {
    expect(isFiguralQuestion('TIU', 'Figural')).toBe(true);
    expect(isFiguralQuestion('tiu', '  FIGURAL ')).toBe(true);
    expect(isFiguralQuestion('TIU', 'Verbal')).toBe(false);
    expect(isFiguralQuestion('TWK', 'Figural')).toBe(false);
    expect(isFiguralQuestion('TKP', 'Figural')).toBe(false);
  });

  it('rejects missing option images', () => {
    expect(() => validateFiguralImage(null, 'opsi A')).toThrow(
      'Gambar opsi A wajib diunggah untuk soal Figural.',
    );
    expect(() => validateFiguralImage(new File([], 'a.png', { type: 'image/png' }), 'opsi A')).toThrow(
      'Gambar opsi A wajib diunggah untuk soal Figural.',
    );
  });

  it('rejects oversized or wrong-type images', () => {
    expect(() => validateFiguralImage(makeFile(6 * 1024 * 1024, 'image/png'), 'stimulus')).toThrow(
      'maksimal 5 MB',
    );
    expect(() => validateFiguralImage(makeFile(100, 'image/gif'), 'stimulus')).toThrow(
      'harus PNG, JPEG, atau WebP',
    );
  });

  it('accepts valid images and builds namespaced storage paths', () => {
    const file = makeFile(100, 'image/png');
    expect(validateFiguralImage(file, 'stimulus')).toBe(file);
    expect(figuralStoragePath('uid-1', 'qid-2', 'stimulus', 'png')).toBe('uid-1/qid-2/stimulus.png');
    expect(figuralStoragePath('uid-1', 'qid-2', 'A', 'jpg')).toBe('uid-1/qid-2/A.jpg');
  });

  it('normalizes jpeg extension to jpg', () => {
    expect(figuralExtension('image/jpeg')).toBe('jpg');
    expect(figuralExtension('image/png')).toBe('png');
    expect(figuralExtension('image/webp')).toBe('webp');
  });
});

describe('question schema optional option text', () => {
  const baseOptions = {
    option_A: 'Pola A',
    option_B: 'Pola B',
    option_C: 'Pola C',
    option_D: 'Pola D',
    option_E: 'Pola E',
  };

  function twkRow(overrides: Record<string, unknown> = {}) {
    return {
      type: 'TWK',
      categoryId: 'cat-1',
      subcategory: 'Nasionalisme',
      pertanyaan: 'Soal?',
      tingkatKesulitan: 'mudah',
      kunciJawaban: 'A',
      ...baseOptions,
      ...overrides,
    };
  }

  function tiuRow(subcategory: string, overrides: Record<string, unknown> = {}) {
    return {
      type: 'TIU',
      categoryId: 'cat-2',
      subcategory,
      pertanyaan: 'Soal?',
      tingkatKesulitan: 'mudah',
      kunciJawaban: 'A',
      ...baseOptions,
      ...overrides,
    };
  }

  it('allows empty option text for TIU Figural', async () => {
    const { questionSubmissionSchema } = await import('@/lib/contributor/question-schema');
    const result = questionSubmissionSchema.safeParse(
      tiuRow('Figural', { option_A: '', option_B: '', option_C: '', option_D: '', option_E: '' }),
    );
    expect(result.success).toBe(true);
  });

  it('allows partially filled options for TIU Figural', async () => {
    const { questionSubmissionSchema } = await import('@/lib/contributor/question-schema');
    const result = questionSubmissionSchema.safeParse(tiuRow('figural', { option_A: '' }));
    expect(result.success).toBe(true);
  });

  it('rejects empty option text for TIU non-Figural', async () => {
    const { questionSubmissionSchema } = await import('@/lib/contributor/question-schema');
    const result = questionSubmissionSchema.safeParse(tiuRow('Verbal', { option_B: '' }));
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Opsi B wajib diisi');
    }
  });

  it('rejects empty option text for TWK', async () => {
    const { questionSubmissionSchema } = await import('@/lib/contributor/question-schema');
    const result = questionSubmissionSchema.safeParse(twkRow({ option_C: '' }));
    expect(result.success).toBe(false);
  });
});
