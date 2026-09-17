export type UserRole = 'user' | 'superuser';

export function hasRole(
  role: string | null | undefined,
  expectedRole: UserRole,
): boolean {
  return role === expectedRole;
}

export function isSuperuser(role: string | null | undefined): boolean {
  return hasRole(role, 'superuser');
}
