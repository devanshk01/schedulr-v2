import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const { courseName, lectures, tutorials, labs, credits } = await req.json();
    const data: Record<string, unknown> = {};
    if (courseName?.trim()) data.courseName = courseName.trim();
    if (lectures !== undefined) data.lectures = parseInt(lectures) || 0;
    if (tutorials !== undefined) data.tutorials = parseInt(tutorials) || 0;
    if (labs !== undefined) data.labs = parseInt(labs) || 0;
    if (credits !== undefined) data.credits = parseInt(credits) || 0;
    const course = await prisma.course.update({ where: { id }, data });
    return successResponse(course);
  } catch { return errorResponse('Course not found', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const used = await prisma.timetableEntry.findFirst({ where: { courseId: id } });
    if (used) return errorResponse('Cannot delete: course has timetable entries', 409);
    await prisma.course.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Course not found', 404); }
}
