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
    question: 'Ibukota Indonesia?',
    option_a: 'Jakarta',
    option_b: 'Bandung',
    option_c: 'Surabaya',
    option_d: 'Medan',
    option_e: 'Makassar',
  },
  {
    id: 'q2',
    question: '2 + 2 = ?',
    option_a: '3',
    option_b: '4',
    option_c: '5',
    option_d: '6',
    option_e: '7',
  },
];

describe('QuizQuestionForm', () => {
  beforeEach(() => mockSubmitAttempt.mockClear());

  it('moves between questions and submits selected answers', async () => {
    const user = userEvent.setup();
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
        { questionId: 'q1', selectedAnswer: 'A' },
        { questionId: 'q2', selectedAnswer: 'B' },
      ],
    });
  });

  it('shows a server error and re-enables submission', async () => {
    mockSubmitAttempt.mockRejectedValueOnce(new Error('Gagal menyimpan'));
    const user = userEvent.setup();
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
