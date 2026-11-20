import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { verifyPassword, hashPassword } from '@/lib/auth-utils';
import { successResponse, errorResponse, validationErrorResponse } from '@/lib/api-response';

// ─── GET /api/profile — return current user profile ────────

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return errorResponse('Not authenticated', 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      return errorResponse('User not found', 404);
    }

    return successResponse(user);
  } catch (error) {
    console.error('Profile GET error:', error);
    return errorResponse('Internal server error', 500);
  }
}

// ─── PUT /api/profile — update current user profile ────────

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return errorResponse('Not authenticated', 401);
    }

    const body = await request.json();
    const { name, email, currentPassword, newPassword } = body;

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    });

    if (!user) {
      return errorResponse('User not found', 404);
    }

    const role = user.role;

    // ── Students cannot edit their profile ─────────────────
    if (role === 'student') {
      return errorResponse('Students cannot edit their profile. Contact your administrator.', 403);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updateData: Record<string, any> = {};

    // ── Password change (all editable roles) ───────────────
    if (newPassword) {
      if (!currentPassword) {
        return validationErrorResponse({
          currentPassword: 'Current password is required to change password',
        });
      }
      const isValid = await verifyPassword(currentPassword, user.passwordHash);
      if (!isValid) {
        return errorResponse('Current password is incorrect', 403);
      }
      if (newPassword.length < 6) {
        return validationErrorResponse({
          newPassword: 'New password must be at least 6 characters',
        });
      }
      updateData.passwordHash = await hashPassword(newPassword);
    }

    // ── Name & email (faculty: name and email only; admin: anything) ──
    if (role === 'faculty') {
      if (name !== undefined) updateData.name = name.trim();
      if (email !== undefined) {
        const normalizedEmail = email.toLowerCase().trim();
        const existing = await prisma.user.findFirst({
          where: { email: normalizedEmail, id: { not: user.id } },
        });
        if (existing) {
          return errorResponse('This email is already in use', 409);
        }
        updateData.email = normalizedEmail;
      }
    } else if (role === 'admin') {
      // Admin can update name, email, username
      if (name !== undefined) updateData.name = name.trim();
      if (email !== undefined) {
        const normalizedEmail = email.toLowerCase().trim();
        const existing = await prisma.user.findFirst({
          where: { email: normalizedEmail, id: { not: user.id } },
        });
        if (existing) {
          return errorResponse('This email is already in use', 409);
        }
        updateData.email = normalizedEmail;
      }
      if (body.username !== undefined) {
        const trimmedUsername = body.username.trim();
        if (trimmedUsername.length < 3) {
          return validationErrorResponse({ username: 'Username must be at least 3 characters' });
        }
        const existing = await prisma.user.findFirst({
          where: { username: trimmedUsername, id: { not: user.id } },
        });
        if (existing) {
          return errorResponse('This username is already taken', 409);
        }
        updateData.username = trimmedUsername;
      }
    }

    if (Object.keys(updateData).length === 0) {
      return errorResponse('No fields to update', 400);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        username: true,
        name: true,
        role: true,
        updatedAt: true,
      },
    });

    return successResponse(updated);
  } catch (error) {
    console.error('Profile PUT error:', error);
    return errorResponse('Internal server error', 500);
  }
}
