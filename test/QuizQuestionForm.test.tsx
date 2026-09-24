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
    question_options: [
      { id: 'a1', label: 'A' as const, teks: 'Jakarta' },
      { id: 'b1', label: 'B' as const, teks: 'Bandung' },
      { id: 'c1', label: 'C' as const, teks: 'Surabaya' },
      { id: 'd1', label: 'D' as const, teks: 'Medan' },
      { id: 'e1', label: 'E' as const, teks: 'Makassar' },
    ],
  },
  {
    id: 'q2',
    pertanyaan: '2 + 2 = ?',
    question_options: [
      { id: 'a2', label: 'A' as const, teks: '3' },
      { id: 'b2', label: 'B' as const, teks: '4' },
      { id: 'c2', label: 'C' as const, teks: '5' },
      { id: 'd2', label: 'D' as const, teks: '6' },
      { id: 'e2', label: 'E' as const, teks: '7' },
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
    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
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
});
