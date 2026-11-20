import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

// GET — return active config with assignments
export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const config = await prisma.courseSlotConfig.findFirst({
      where: { isActive: true },
      include: {
        assignments: {
          include: { course: true },
          orderBy: { slotNumber: 'asc' },
        },
      },
    });
    return successResponse({ config });
  } catch (e) {
    console.error('Course slots GET error:', e);
    return errorResponse('Failed to fetch course slot config', 500);
  }
}

// POST — create or update active config
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const { name, totalSlots } = await req.json();
    const slots = totalSlots ?? 8;
    if (slots < 1 || slots > 20) return errorResponse('totalSlots must be between 1 and 20', 400);

    // Check for existing active config
    const existing = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });

    if (existing) {
      // If reducing totalSlots, remove assignments in slots beyond new total
      if (slots < existing.totalSlots) {
        await prisma.courseSlotAssignment.deleteMany({
          where: { configId: existing.id, slotNumber: { gt: slots } },
        });
      }
      const updated = await prisma.courseSlotConfig.update({
        where: { id: existing.id },
        data: {
          totalSlots: slots,
          ...(name ? { name: name.trim() } : {}),
        },
        include: {
          assignments: { include: { course: true }, orderBy: { slotNumber: 'asc' } },
        },
      });
      return successResponse({ config: updated });
    }

    // Create new
    const config = await prisma.courseSlotConfig.create({
      data: {
        totalSlots: slots,
        name: name?.trim() || 'Default Config',
        isActive: true,
      },
      include: { assignments: { include: { course: true } } },
    });
    return successResponse({ config }, 201);
  } catch (e) {
    console.error('Course slots POST error:', e);
    return errorResponse('Failed to save course slot config', 500);
  }
}

// DELETE — delete active config (cascades assignments)
export async function DELETE() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const existing = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
    if (!existing) return errorResponse('No active config found', 404);

    await prisma.courseSlotConfig.delete({ where: { id: existing.id } });
    return successResponse({ message: 'Config deleted' });
  } catch (e) {
    console.error('Course slots DELETE error:', e);
    return errorResponse('Failed to delete course slot config', 500);
  }
}
