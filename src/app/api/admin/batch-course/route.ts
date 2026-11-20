import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const assignments = await prisma.batchCourse.findMany({
    include: { batch: true, course: true, category: true },
    orderBy: { createdAt: 'desc' },
  });
  return successResponse(assignments);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { batchId, courseId, categoryId, studentsEnrolled } = await req.json();
    if (!batchId || !courseId) return errorResponse('Batch and Course are required', 400);
    const existing = await prisma.batchCourse.findFirst({ where: { batchId, courseId } });
    if (existing) return errorResponse('This Batch-Course assignment already exists', 409);
    const assignment = await prisma.batchCourse.create({
      data: { batchId, courseId, categoryId: categoryId || null, studentsEnrolled: parseInt(studentsEnrolled) || 0 },
      include: { batch: true, course: true, category: true },
    });
    return successResponse(assignment, 201);
  } catch { return errorResponse('Server error', 500); }
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { id } = await req.json();
    if (!id) return errorResponse('Assignment ID is required', 400);
    await prisma.batchCourse.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Assignment not found', 404); }
}
