import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const { program, branch, semester, section, strength } = await req.json();
  try {
    const updated = await prisma.batch.update({ where: { id }, data: { ...(program && { program: program.trim() }), ...(branch && { branch: branch.trim() }), ...(semester !== undefined && { semester: parseInt(semester) }), section: section?.trim() || null, ...(strength !== undefined && { strength: parseInt(strength) }) } });
    return successResponse(updated);
  } catch { return errorResponse('Batch not found or duplicate', 404); }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const { id } = await params;
  const used = await prisma.batchCourse.count({ where: { batchId: id } });
  if (used > 0) return errorResponse('Batch is used in course assignments. Remove those first.', 400);
  try { await prisma.batch.delete({ where: { id } }); return successResponse({ message: 'Deleted' }); }
  catch { return errorResponse('Batch not found', 404); }
}
