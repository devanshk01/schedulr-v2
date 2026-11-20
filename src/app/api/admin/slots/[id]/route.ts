import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const { slotName, dayOfWeek, startTime, endTime, isBreak } = await req.json();
    const slot = await prisma.slot.update({ where: { id }, data: { slotName: slotName?.trim(), dayOfWeek: dayOfWeek?.trim(), startTime, endTime, isBreak: !!isBreak } });
    return successResponse(slot);
  } catch { return errorResponse('Slot not found or conflict', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  try {
    const used = await prisma.timetableEntry.findFirst({ where: { slotId: id } });
    if (used) return errorResponse('Cannot delete: slot is used in a timetable entry', 409);
    await prisma.slot.delete({ where: { id } });
    return successResponse({ deleted: true });
  } catch { return errorResponse('Slot not found', 404); }
}
