export type QuestionStatus = 'draft' | 'pending_review' | 'approved' | 'rejected';

const transitions: Record<QuestionStatus, readonly QuestionStatus[]> = {
  draft: ['pending_review'],
  pending_review: ['approved', 'rejected'],
  approved: ['pending_review'],
  rejected: ['pending_review'],
};

export function canTransitionQuestionStatus(
  from: QuestionStatus,
  to: QuestionStatus,
): boolean {
  return transitions[from].includes(to);
}

export function canSubmitQuestionForReview(status: QuestionStatus): boolean {
  return status === 'draft' || status === 'rejected';
}

export function transitionQuestionStatus(
  from: QuestionStatus,
  to: QuestionStatus,
): QuestionStatus {
  if (!canTransitionQuestionStatus(from, to)) {
    throw new Error(`Invalid question status transition: ${from} -> ${to}`);
  }

  return to;
}
