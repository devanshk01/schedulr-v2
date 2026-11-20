import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const day = req.nextUrl.searchParams.get('dayOfWeek') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = day ? { dayOfWeek: day } : {};
  const slots = await prisma.slot.findMany({ where, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] });
  return successResponse(slots);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { slotName, dayOfWeek, startTime, endTime, isBreak } = await req.json();
    if (!slotName?.trim()) return errorResponse('Slot Name is required', 400);
    if (!dayOfWeek?.trim()) return errorResponse('Day of Week is required', 400);
    if (!startTime || !endTime) return errorResponse('Start and End time are required', 400);
    const slot = await prisma.slot.create({ data: { slotName: slotName.trim(), dayOfWeek: dayOfWeek.trim(), startTime, endTime, isBreak: !!isBreak } });
    return successResponse(slot, 201);
  } catch { return errorResponse('Slot already exists for that day/time or server error', 409); }
}
