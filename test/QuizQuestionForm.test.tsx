import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import QuizQuestionForm from '@/components/QuizQuestionForm';

const mockSubmitAttempt = jest.fn().mockResolvedValue(undefined);

jest.mock('@/app/actions', () => ({
  submitAttempt: (...args: unknown[]) => mockSubmitAttempt(...args),
}));

const questions = [
  {
    id: 'q1',
    pertanyaan: 'Ibukota Indonesia?',
    image_url: null,
    image_alt_text: null,
    question_options: [
      { id: 'a1', label: 'A' as const, teks: 'Jakarta', image_url: null },
      { id: 'b1', label: 'B' as const, teks: 'Bandung', image_url: null },
      { id: 'c1', label: 'C' as const, teks: 'Surabaya', image_url: null },
      { id: 'd1', label: 'D' as const, teks: 'Medan', image_url: null },
      { id: 'e1', label: 'E' as const, teks: 'Makassar', image_url: null },
    ],
  },
  {
    id: 'q2',
    pertanyaan: '2 + 2 = ?',
    image_url: null,
    image_alt_text: null,
    question_options: [
      { id: 'a2', label: 'A' as const, teks: '3', image_url: null },
      { id: 'b2', label: 'B' as const, teks: '4', image_url: null },
      { id: 'c2', label: 'C' as const, teks: '5', image_url: null },
      { id: 'd2', label: 'D' as const, teks: '6', image_url: null },
      { id: 'e2', label: 'E' as const, teks: '7', image_url: null },
    ],
  },
];

describe('QuizQuestionForm', () => {
  beforeEach(() => mockSubmitAttempt.mockClear());

  it('moves between questions and submits selected answers', async () => {
    // user-event v14 menyisipkan delay buatan antar-event; delay:null membuat
    // 5 klik berurutan muat dalam budget Jest (issue #65). Tanpa ini test
    // flaky timeout 5000ms bahkan di main murni.
    const user = userEvent.setup({ delay: null });
    render(
      <QuizQuestionForm
        categoryCode="TWK"
        clusterOwnerId="public"
        questions={questions}
      />,
    );

    expect(screen.getByText('Ibukota Indonesia?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^A\./ }));
    // Peta soal: soal 1 sudah dijawab, lompat ke soal 2 via peta.
    expect(screen.getByRole('button', { name: 'Soal 1, sudah dijawab' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Soal 2, belum dijawab' }));
    expect(screen.getByText('2 + 2 = ?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^B\./ }));
    await user.click(screen.getByRole('button', { name: 'Submit jawaban' }));

    expect(mockSubmitAttempt).toHaveBeenCalledWith({
      categoryCode: 'TWK',
      clusterOwnerId: 'public',
      answers: [
        { questionId: 'q1', selectedOptionId: 'a1' },
        { questionId: 'q2', selectedOptionId: 'b2' },
      ],
    });
  }, 15000);

  it('shows a server error and re-enables submission', async () => {
    mockSubmitAttempt.mockRejectedValueOnce(new Error('Gagal menyimpan'));
    const user = userEvent.setup({ delay: null });
    render(
      <QuizQuestionForm
        categoryCode="TWK"
        clusterOwnerId="public"
        questions={[questions[0]]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^A\./ }));
    await user.click(screen.getByRole('button', { name: 'Submit jawaban' }));

    expect(await screen.findByText('Gagal menyimpan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit jawaban' })).toBeEnabled();
  });

  it('toggles the question map and keeps the caption below it', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <QuizQuestionForm
        categoryCode="TWK"
        clusterOwnerId="public"
        questions={questions}
      />,
    );

    expect(screen.getByText('Soal 1 dari 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sembunyikan peta soal' }));
    expect(screen.queryByRole('button', { name: 'Soal 1, sudah dijawab' })).not.toBeInTheDocument();
    expect(screen.queryByText('Soal 1 dari 2')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tampilkan peta soal' }));
    expect(screen.getByRole('button', { name: 'Soal 2, belum dijawab' })).toBeInTheDocument();
    expect(screen.getByText('Soal 1 dari 2')).toBeInTheDocument();
  }, 15000);

  it('renders figural stimulus and option images with mandatory text', async () => {
    const user = userEvent.setup({ delay: null });
    render(
      <QuizQuestionForm
        categoryCode="TIU"
        clusterOwnerId="public"
        questions={[
          {
            id: 'qf',
            pertanyaan: 'Pilih gambar yang berbeda.',
            image_url: 'https://example.test/stimulus.jpg',
            image_alt_text: 'Stimulus figural',
            question_options: (['A', 'B', 'C', 'D', 'E'] as const).map((label) => ({
              id: `o-${label}`,
              label,
              teks: `Pola ${label}`,
              image_url: `https://example.test/opsi-${label}.jpg`,
            })),
          },
        ]}
      />,
    );

    expect(screen.getByAltText('Stimulus figural')).toBeInTheDocument();
    expect(screen.getByAltText('Gambar opsi A')).toBeInTheDocument();
    expect(screen.getByText('Pola A')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^C\./ }));
    await user.click(screen.getByRole('button', { name: 'Submit jawaban' }));

    expect(mockSubmitAttempt).toHaveBeenCalledWith({
      categoryCode: 'TIU',
      clusterOwnerId: 'public',
      answers: [{ questionId: 'qf', selectedOptionId: 'o-C' }],
    });
  }, 15000);
});
