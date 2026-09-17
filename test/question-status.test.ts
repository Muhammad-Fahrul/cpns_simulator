import {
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

  it('rejects skipping review or changing an approved question directly', () => {
    expect(canTransitionQuestionStatus('draft', 'approved')).toBe(false);
    expect(() => transitionQuestionStatus('approved', 'rejected')).toThrow(
      'Invalid question status transition',
    );
  });
});
