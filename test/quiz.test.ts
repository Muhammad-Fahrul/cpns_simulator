import { calculateScore } from '@/lib/quiz';

describe('calculateScore', () => {
  it('calculates correct answers and a rounded percentage', () => {
    expect(
      calculateScore([
        { selectedAnswer: 'A', correctAnswer: 'A' },
        { selectedAnswer: 'B', correctAnswer: 'C' },
        { selectedAnswer: null, correctAnswer: 'D' },
      ]),
    ).toEqual({ correctAnswers: 1, totalQuestions: 3, score: 33.33 });
  });

  it('returns zero for an empty quiz', () => {
    expect(calculateScore([])).toEqual({
      correctAnswers: 0,
      totalQuestions: 0,
      score: 0,
    });
  });
});
