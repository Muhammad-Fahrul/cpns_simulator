import {
  canSubmitQuestionForReview,
  canTransitionQuestionStatus,
  transitionQuestionStatus,
} from '@/lib/contributor/status';

describe('question status transitions', () => {
  it.each([
    ['draft', 'pending_review'],
    ['pending_review', 'approved'],
    ['pending_review', 'rejected'],
    ['approved', 'pending_review'],
    ['rejected', 'pending_review'],
  ] as const)('allows %s to %s', (from, to) => {
    expect(canTransitionQuestionStatus(from, to)).toBe(true);
    expect(transitionQuestionStatus(from, to)).toBe(to);
  });

  it('only allows draft and rejected to be submitted for review', () => {
    expect(canSubmitQuestionForReview('draft')).toBe(true);
    expect(canSubmitQuestionForReview('rejected')).toBe(true);
    expect(canSubmitQuestionForReview('pending_review')).toBe(false);
    expect(canSubmitQuestionForReview('approved')).toBe(false);
  });

  it('rejects skipping review or changing an approved question directly', () => {
    expect(canTransitionQuestionStatus('draft', 'approved')).toBe(false);
    expect(() => transitionQuestionStatus('approved', 'rejected')).toThrow(
      'Invalid question status transition',
    );
  });
});
