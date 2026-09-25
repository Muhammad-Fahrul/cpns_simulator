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
