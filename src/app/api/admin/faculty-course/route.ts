import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const mappings = await prisma.facultyCourse.findMany({
    include: { faculty: true, course: true },
    orderBy: { createdAt: 'desc' },
  });
  return successResponse(mappings);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { facultyId, courseId } = await req.json();
    if (!facultyId || !courseId) return errorResponse('Faculty and Course are required', 400);
    const existing = await prisma.facultyCourse.findFirst({ where: { facultyId, courseId } });
    if (existing) return errorResponse('This Faculty-Course mapping already exists', 409);
    const mapping = await prisma.facultyCourse.create({
      data: { facultyId, courseId },
      include: { faculty: true, course: true },
    });
    return successResponse(mapping, 201);
  } catch { return errorResponse('Server error', 500); }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { id } = await req.json();
    if (!id) return errorResponse('Mapping ID is required', 400);
    await prisma.facultyCourse.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Mapping not found', 404); }
}
