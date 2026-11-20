import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const search = req.nextUrl.searchParams.get('search') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = search ? { OR: [{ courseCode: { contains: search } }, { courseName: { contains: search } }] } : {};
  const courses = await prisma.course.findMany({ where, orderBy: { courseCode: 'asc' } });
  return successResponse(courses);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { courseCode, courseName, lectures, tutorials, labs, credits } = await req.json();
    if (!courseCode?.trim()) return errorResponse('Course Code is required', 400);
    if (!courseName?.trim()) return errorResponse('Course Name is required', 400);
    const existing = await prisma.course.findUnique({ where: { courseCode: courseCode.trim() } });
    if (existing) return errorResponse('Course Code already exists', 409);
    const course = await prisma.course.create({ data: { courseCode: courseCode.trim(), courseName: courseName.trim(), lectures: parseInt(lectures) || 0, tutorials: parseInt(tutorials) || 0, labs: parseInt(labs) || 0, credits: parseInt(credits) || 0 } });
    return successResponse(course, 201);
  } catch (e) { console.error(e); return errorResponse('Server error', 500); }
}
