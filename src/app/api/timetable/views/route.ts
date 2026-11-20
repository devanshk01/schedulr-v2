import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

// GET: View published timetable with filters (accessible to all authenticated users)
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return errorResponse('Unauthorized', 401);

  const sp = req.nextUrl.searchParams;
  const view = sp.get('view') || 'complete'; // complete, batch, faculty, room
  const batchId = sp.get('batchId');
  const facultyId = sp.get('facultyId');
  const classroomId = sp.get('classroomId');

  // For admin, allow viewing any timetable by ID
  let timetableId = sp.get('timetableId');
  
  if (!timetableId) {
    // Find the published timetable
    const published = await prisma.timetable.findFirst({ where: { status: 'published' } });
    if (!published) return successResponse({ entries: [], timetable: null, message: 'No published timetable available.' });
    timetableId = published.id;
  } else if (session.user.role !== 'admin') {
    // Non-admins can only view published timetables
    const tt = await prisma.timetable.findUnique({ where: { id: timetableId } });
    if (!tt || tt.status !== 'published') return errorResponse('Timetable not available', 403);
  }

  // Build filter
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { timetableId };
  if (view === 'batch' && batchId) where.batchId = batchId;
  if (view === 'faculty' && facultyId) where.facultyId = facultyId;
  if (view === 'room' && classroomId) where.classroomId = classroomId;

  const entries = await prisma.timetableEntry.findMany({
    where,
    include: {
      course: true,
      faculty: true,
      classroom: true,
      slot: true,
      batch: true,
    },
    orderBy: [{ slot: { dayOfWeek: 'asc' } }, { slot: { startTime: 'asc' } }],
  });

  const timetable = await prisma.timetable.findUnique({ where: { id: timetableId } });

  // Also return filter options
  const [allBatches, allFaculty, allClassrooms] = await Promise.all([
    prisma.batch.findMany({ orderBy: [{ program: 'asc' }, { branch: 'asc' }, { semester: 'asc' }] }),
    prisma.faculty.findMany({ orderBy: { facultyCode: 'asc' } }),
    prisma.classroom.findMany({ orderBy: { classroomName: 'asc' } }),
  ]);

  return successResponse({
    timetable,
    entries,
    filters: { batches: allBatches, faculty: allFaculty, classrooms: allClassrooms },
  });
}
