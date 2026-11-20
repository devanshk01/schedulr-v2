import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const roomType = req.nextUrl.searchParams.get('roomType') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = roomType ? { roomType } : {};
  const classrooms = await prisma.classroom.findMany({ where, orderBy: { classroomName: 'asc' } });
  return successResponse(classrooms);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { classroomName, capacity, roomType } = await req.json();
    if (!classroomName?.trim()) return errorResponse('Classroom Name is required', 400);
    if (!capacity || parseInt(capacity) < 1) return errorResponse('Capacity must be >= 1', 400);
    const existing = await prisma.classroom.findUnique({ where: { classroomName: classroomName.trim() } });
    if (existing) return errorResponse('Classroom Name already exists', 409);
    const classroom = await prisma.classroom.create({ data: { classroomName: classroomName.trim(), capacity: parseInt(capacity), roomType: roomType || 'classroom' } });
    return successResponse(classroom, 201);
  } catch (e) { console.error(e); return errorResponse('Server error', 500); }
}
