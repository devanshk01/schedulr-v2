import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const search = req.nextUrl.searchParams.get('search') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = search ? { OR: [{ facultyCode: { contains: search } }, { facultyName: { contains: search } }] } : {};
  const faculty = await prisma.faculty.findMany({ where, orderBy: { facultyCode: 'asc' } });
  return successResponse(faculty);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { facultyCode, facultyName, facultyEmail, maxLoad } = await req.json();
    if (!facultyCode?.trim()) return errorResponse('Faculty Code is required', 400);
    if (!facultyName?.trim()) return errorResponse('Faculty Name is required', 400);
    const existing = await prisma.faculty.findUnique({ where: { facultyCode: facultyCode.trim() } });
    if (existing) return errorResponse('Faculty Code already exists', 409);
    const faculty = await prisma.faculty.create({ data: { facultyCode: facultyCode.trim(), facultyName: facultyName.trim(), facultyEmail: facultyEmail?.trim() || null, maxLoad: parseInt(maxLoad) || 20 } });
    return successResponse(faculty, 201);
  } catch (e) { console.error(e); return errorResponse('Server error', 500); }
}
