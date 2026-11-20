import { hash, compare } from 'bcryptjs';
import { auth } from '@/lib/auth';
import type { Session } from 'next-auth';

// ─── Session helpers ───────────────────────────────────────

/** Convenience wrapper – returns the session or null. */
export async function getServerSession(): Promise<Session | null> {
  return await auth();
}

/** Throws a 401-style error if the session is missing or the user is absent. */
export function requireAuth(session: Session | null): asserts session is Session {
  if (!session?.user) {
    throw new AuthError('Not authenticated', 401);
  }
}

/** Throws a 403-style error if the user is not an admin. */
export function requireAdmin(session: Session | null): void {
  requireAuth(session);
  if (session.user.role !== 'admin') {
    throw new AuthError('Forbidden: admin access required', 403);
  }
}

// ─── Password helpers ──────────────────────────────────────

const SALT_ROUNDS = 12;

export async function hashPassword(password: string): Promise<string> {
  return hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return compare(password, hashedPassword);
}

// ─── Role determination ────────────────────────────────────

function envList(key: string): string[] {
  const raw = process.env[key];
  if (!raw) return [];
  return raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return envList('ADMIN_EMAILS').includes(email.toLowerCase());
}

export function isFacultyEmail(email: string): boolean {
  return envList('FACULTY_EMAIL_ALLOWLIST').includes(email.toLowerCase());
}

/**
 * Determine the role for a given email address.
 * Priority: admin > faculty > student
 */
export function determineRole(email: string): 'admin' | 'faculty' | 'student' {
  if (isAdminEmail(email)) return 'admin';
  if (isFacultyEmail(email)) return 'faculty';
  return 'student';
}

// ─── Custom error class ────────────────────────────────────

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
  }
}
