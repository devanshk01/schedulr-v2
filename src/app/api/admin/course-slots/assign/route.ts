import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

// POST — assign a course to a slot
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const { courseId, slotNumber } = await req.json();
    if (!courseId || !slotNumber) return errorResponse('courseId and slotNumber are required', 400);

    const config = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
    if (!config) return errorResponse('No active course slot config. Create one first.', 404);

    if (slotNumber < 1 || slotNumber > config.totalSlots) {
      return errorResponse(`slotNumber must be between 1 and ${config.totalSlots}`, 400);
    }

    // Verify course exists
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) return errorResponse('Course not found', 404);

    // Check if already assigned in this config
    const existing = await prisma.courseSlotAssignment.findUnique({
      where: { configId_courseId: { configId: config.id, courseId } },
    });
    if (existing) {
      return errorResponse(`Course ${course.courseCode} is already assigned to Slot-${existing.slotNumber}. Use PUT to move it.`, 409);
    }

    const assignment = await prisma.courseSlotAssignment.create({
      data: { configId: config.id, courseId, slotNumber },
      include: { course: true },
    });
    return successResponse({ assignment }, 201);
  } catch (e) {
    console.error('Course slot assign POST error:', e);
    return errorResponse('Failed to assign course to slot', 500);
  }
}

// PUT — move a course to a different slot
export async function PUT(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const { courseId, slotNumber } = await req.json();
    if (!courseId || !slotNumber) return errorResponse('courseId and slotNumber are required', 400);

    const config = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
    if (!config) return errorResponse('No active course slot config', 404);

    if (slotNumber < 1 || slotNumber > config.totalSlots) {
      return errorResponse(`slotNumber must be between 1 and ${config.totalSlots}`, 400);
    }

    const existing = await prisma.courseSlotAssignment.findUnique({
      where: { configId_courseId: { configId: config.id, courseId } },
    });
    if (!existing) return errorResponse('Course is not assigned to any slot in this config', 404);

    const updated = await prisma.courseSlotAssignment.update({
      where: { id: existing.id },
      data: { slotNumber },
      include: { course: true },
    });
    return successResponse({ assignment: updated });
  } catch (e) {
    console.error('Course slot assign PUT error:', e);
    return errorResponse('Failed to move course', 500);
  }
}

// DELETE — remove a course assignment
export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const { courseId } = await req.json();
    if (!courseId) return errorResponse('courseId is required', 400);

    const config = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
    if (!config) return errorResponse('No active course slot config', 404);

    const existing = await prisma.courseSlotAssignment.findUnique({
      where: { configId_courseId: { configId: config.id, courseId } },
    });
    if (!existing) return errorResponse('Course is not assigned to any slot', 404);

    await prisma.courseSlotAssignment.delete({ where: { id: existing.id } });
    return successResponse({ message: 'Assignment removed' });
  } catch (e) {
    console.error('Course slot assign DELETE error:', e);
    return errorResponse('Failed to remove assignment', 500);
  }
}
