import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const { categoryName } = await req.json();
  if (!categoryName?.trim()) return errorResponse('Category Name is required', 400);
  try {
    const updated = await prisma.category.update({ where: { id }, data: { categoryName: categoryName.trim() } });
    return successResponse(updated);
  } catch { return errorResponse('Category not found or name already exists', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const used = await prisma.batchCourse.count({ where: { categoryId: id } });
  if (used > 0) return errorResponse('Category is in use by batch-course assignments. Remove those first.', 400);
  try {
    await prisma.category.delete({ where: { id } });
    return successResponse({ message: 'Deleted' });
  } catch { return errorResponse('Category not found', 404); }
}
