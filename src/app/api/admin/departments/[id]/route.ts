import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const { departmentName } = await req.json();
    if (!departmentName?.trim()) return errorResponse('Department Name is required', 400);
    const dept = await prisma.department.update({ where: { id }, data: { departmentName: departmentName.trim() } });
    return successResponse(dept);
  } catch { return errorResponse('Department not found or name conflict', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    await prisma.department.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Department not found', 404); }
}
