import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true, username: true, name: true, role: true, isActive: true, createdAt: true, updatedAt: true } });
  if (!user) return errorResponse('User not found', 404);
  return successResponse(user);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const body = await req.json();
  const { role, isActive } = body;

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return errorResponse('User not found', 404);

  // Prevent demoting the last active admin
  if (user.role === 'admin' && role && role !== 'admin') {
    const adminCount = await prisma.user.count({ where: { role: 'admin', isActive: true } });
    if (adminCount <= 1) return errorResponse('Cannot demote the last active admin account', 400);
  }
  if (user.role === 'admin' && isActive === false) {
    const adminCount = await prisma.user.count({ where: { role: 'admin', isActive: true } });
    if (adminCount <= 1) return errorResponse('Cannot disable the last active admin account', 400);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = {};
  if (role && ['admin', 'faculty', 'student'].includes(role)) data.role = role;
  if (typeof isActive === 'boolean') data.isActive = isActive;

  const updated = await prisma.user.update({ where: { id }, data, select: { id: true, email: true, username: true, name: true, role: true, isActive: true } });
  return successResponse(updated);
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  // Soft delete
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return errorResponse('User not found', 404);
  if (user.role === 'admin') {
    const adminCount = await prisma.user.count({ where: { role: 'admin', isActive: true } });
    if (adminCount <= 1) return errorResponse('Cannot disable the last active admin', 400);
  }
  await prisma.user.update({ where: { id }, data: { isActive: false } });
  return successResponse({ message: 'User disabled' });
}
