import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const search = req.nextUrl.searchParams.get('search') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = search ? { categoryName: { contains: search } } : {};
  const categories = await prisma.category.findMany({ where, orderBy: { categoryName: 'asc' } });
  return successResponse(categories);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { categoryName } = await req.json();
    if (!categoryName?.trim()) return errorResponse('Category Name is required', 400);
    const existing = await prisma.category.findUnique({ where: { categoryName: categoryName.trim() } });
    if (existing) return errorResponse('Category already exists', 409);
    const category = await prisma.category.create({ data: { categoryName: categoryName.trim() } });
    return successResponse(category, 201);
  } catch (e) { console.error(e); return errorResponse('Server error', 500); }
}
