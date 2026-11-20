import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const { facultyName, facultyEmail, maxLoad } = await req.json();
    const data: Record<string, unknown> = {};
    if (facultyName?.trim()) data.facultyName = facultyName.trim();
    if (facultyEmail !== undefined) data.facultyEmail = facultyEmail?.trim() || null;
    if (maxLoad !== undefined) data.maxLoad = parseInt(maxLoad) || 20;
    const faculty = await prisma.faculty.update({ where: { id }, data });
    return successResponse(faculty);
  } catch { return errorResponse('Faculty not found', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const used = await prisma.timetableEntry.findFirst({ where: { facultyId: id } });
    if (used) return errorResponse('Cannot delete: faculty has timetable entries', 409);
    await prisma.faculty.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Faculty not found', 404); }
}
