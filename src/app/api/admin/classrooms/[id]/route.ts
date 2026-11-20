import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const { classroomName, capacity, roomType } = await req.json();
    const data: Record<string, unknown> = {};
    if (classroomName?.trim()) data.classroomName = classroomName.trim();
    if (capacity !== undefined) data.capacity = parseInt(capacity) || 1;
    if (roomType) data.roomType = roomType;
    const classroom = await prisma.classroom.update({ where: { id }, data });
    return successResponse(classroom);
  } catch { return errorResponse('Classroom not found or name conflict', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const used = await prisma.timetableEntry.findFirst({ where: { classroomId: id } });
    if (used) return errorResponse('Cannot delete: classroom has timetable entries', 409);
    await prisma.classroom.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Classroom not found', 404); }
}
