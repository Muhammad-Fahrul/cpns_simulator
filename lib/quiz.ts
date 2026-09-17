export type QuizAnswer = 'A' | 'B' | 'C' | 'D' | 'E' | null;

export type ScoredAnswer = {
  selectedAnswer: QuizAnswer;
  correctAnswer: Exclude<QuizAnswer, null>;
};

export function calculateScore(
  answers: ScoredAnswer[],
): { correctAnswers: number; totalQuestions: number; score: number } {
  const correctAnswers = answers.reduce(
    (total, answer) => total + (answer.selectedAnswer === answer.correctAnswer ? 1 : 0),
    0,
  );
  const totalQuestions = answers.length;

  return {
    correctAnswers,
    totalQuestions,
    score:
      totalQuestions === 0
        ? 0
        : Math.round((correctAnswers / totalQuestions) * 100 * 100) / 100,
  };
}
