import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const search = req.nextUrl.searchParams.get('search') || '';
  const role = req.nextUrl.searchParams.get('role') || '';
  const page = parseInt(req.nextUrl.searchParams.get('page') || '1');
  const limit = parseInt(req.nextUrl.searchParams.get('limit') || '50');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (search) where.OR = [{ email: { contains: search } }, { username: { contains: search } }, { name: { contains: search } }];
  if (role) where.role = role;
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' }, select: { id: true, email: true, username: true, name: true, role: true, isActive: true, createdAt: true } }),
    prisma.user.count({ where }),
  ]);
  return successResponse({ users, total, page, limit });
}
