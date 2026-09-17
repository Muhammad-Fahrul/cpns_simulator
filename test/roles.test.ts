import { hasRole, isSuperuser } from '@/lib/auth/roles';

describe('role validation', () => {
  it('only accepts the exact superuser role', () => {
    expect(isSuperuser('superuser')).toBe(true);
    expect(isSuperuser('user')).toBe(false);
    expect(isSuperuser('SUPERUSER')).toBe(false);
    expect(isSuperuser(null)).toBe(false);
  });

  it('validates the requested role without trusting arbitrary values', () => {
    expect(hasRole('user', 'user')).toBe(true);
    expect(hasRole('admin', 'superuser')).toBe(false);
  });
});
