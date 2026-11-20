import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  const departments = await prisma.department.findMany({ orderBy: { departmentName: 'asc' } });
  return successResponse(departments);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);
  try {
    const { departmentName } = await req.json();
    if (!departmentName?.trim()) return errorResponse('Department Name is required', 400);
    const existing = await prisma.department.findUnique({ where: { departmentName: departmentName.trim() } });
    if (existing) return errorResponse('Department already exists', 409);
    const dept = await prisma.department.create({ data: { departmentName: departmentName.trim() } });
    return successResponse(dept, 201);
  } catch { return errorResponse('Server error', 500); }
}
