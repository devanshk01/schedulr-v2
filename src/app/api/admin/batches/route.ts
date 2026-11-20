import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const program = req.nextUrl.searchParams.get('program') || '';
  const branch = req.nextUrl.searchParams.get('branch') || '';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = {};
  if (program) where.program = program;
  if (branch) where.branch = branch;
  const batches = await prisma.batch.findMany({ where, orderBy: [{ program: 'asc' }, { branch: 'asc' }, { semester: 'asc' }] });
  return successResponse(batches);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { program, branch, semester, section, strength } = await req.json();
    if (!program?.trim()) return errorResponse('Program is required', 400);
    if (!branch?.trim()) return errorResponse('Branch is required', 400);
    if (semester === undefined || semester < 1) return errorResponse('Semester must be >= 1', 400);
    const existing = await prisma.batch.findFirst({ where: { program: program.trim(), branch: branch.trim(), semester: parseInt(semester), section: section?.trim() || null } });
    if (existing) return errorResponse('Batch already exists', 409);
    const batch = await prisma.batch.create({ data: { program: program.trim(), branch: branch.trim(), semester: parseInt(semester), section: section?.trim() || null, strength: parseInt(strength) || 0 } });
    return successResponse(batch, 201);
  } catch (e) { console.error(e); return errorResponse('Server error', 500); }
}
