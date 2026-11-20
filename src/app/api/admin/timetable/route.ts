import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const timetables = await prisma.timetable.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { entries: true, conflicts: true } } },
  });
  return successResponse(timetables);
}
