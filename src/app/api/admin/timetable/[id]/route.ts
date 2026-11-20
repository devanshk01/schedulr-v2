import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const timetable = await prisma.timetable.findUnique({
    where: { id },
    include: {
      entries: { include: { course: true, faculty: true, classroom: true, slot: true, batch: true } },
      conflicts: true,
    },
  });
  if (!timetable) return errorResponse('Timetable not found', 404);
  return successResponse(timetable);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const { status } = await req.json();
  try {
    const data: Record<string, unknown> = {};
    if (status === 'published') {
      // Unpublish any currently published timetable first
      await prisma.timetable.updateMany({ where: { status: 'published' }, data: { status: 'draft' } });
      data.status = 'published';
      data.publishedAt = new Date();
    } else if (status === 'draft') {
      data.status = 'draft';
    } else if (status === 'archived') {
      data.status = 'archived';
    }
    const timetable = await prisma.timetable.update({ where: { id }, data });
    return successResponse(timetable);
  } catch { return errorResponse('Timetable not found', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const tt = await prisma.timetable.findUnique({ where: { id } });
    if (!tt) return errorResponse('Timetable not found', 404);
    if (tt.status === 'published') return errorResponse('Cannot delete a published timetable. Unpublish it first.', 409);
    await prisma.timetable.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Delete failed', 500); }
}
