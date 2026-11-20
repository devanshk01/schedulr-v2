import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { hashPassword, determineRole, isAdminEmail } from '@/lib/auth-utils';
import { successResponse, errorResponse, validationErrorResponse } from '@/lib/api-response';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, username, password, name } = body;

    // ── Validate required fields ───────────────────────────
    const errors: Record<string, string> = {};
    if (!email || typeof email !== 'string') errors.email = 'Email is required';
    if (!username || typeof username !== 'string') errors.username = 'Username is required';
    if (!password || typeof password !== 'string') errors.password = 'Password is required';
    if (!name || typeof name !== 'string') errors.name = 'Name is required';

    if (Object.keys(errors).length > 0) {
      return validationErrorResponse(errors);
    }

    // ── Validate email format ──────────────────────────────
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return validationErrorResponse({ email: 'Invalid email format' });
    }

    // ── Validate username ──────────────────────────────────
    if (username.length < 3) {
      return validationErrorResponse({ username: 'Username must be at least 3 characters' });
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return validationErrorResponse({
        username: 'Username may only contain letters, numbers, and underscores',
      });
    }

    // ── Validate password strength ─────────────────────────
    if (password.length < 6) {
      return validationErrorResponse({ password: 'Password must be at least 6 characters' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // ── Block admin email registration ─────────────────────
    if (isAdminEmail(normalizedEmail)) {
      return errorResponse('Admin accounts cannot be registered. Contact your administrator.', 403);
    }

    // ── Check uniqueness ───────────────────────────────────
    const existingEmail = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingEmail) {
      return errorResponse('An account with this email already exists', 409);
    }

    const existingUsername = await prisma.user.findUnique({
      where: { username: username.trim() },
    });
    if (existingUsername) {
      return errorResponse('This username is already taken', 409);
    }

    // ── Determine role & create user ───────────────────────
    const role = determineRole(normalizedEmail);
    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        username: username.trim(),
        passwordHash,
        name: name.trim(),
        role,
      },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    return successResponse(user, 201);
  } catch (error) {
    console.error('Registration error:', error);
    return errorResponse('Internal server error', 500);
  }
}
