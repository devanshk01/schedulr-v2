import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';

interface SlotValidationError {
  rule: string;
  slotNumber: number;
  message: string;
  courses: string[];
}

function isCoreCategory(categoryName: string | null | undefined): boolean {
  if (!categoryName) return false;
  const lower = categoryName.toLowerCase();
  return lower.includes('core') || lower.includes('compulsory') || lower === 'pc'
    || lower === 'programme core' || lower === 'program core';
}

export async function POST() {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const config = await prisma.courseSlotConfig.findFirst({
      where: { isActive: true },
      include: {
        assignments: { include: { course: true } },
      },
    });

    if (!config) return errorResponse('No active course slot config found', 404);
    if (config.assignments.length === 0) {
      return successResponse({ valid: true, errors: [], message: 'No assignments to validate' });
    }

    // Load all batch-course mappings with category info
    const batchCourses = await prisma.batchCourse.findMany({
      include: { batch: true, course: true, category: true },
    });

    // Build courseId → batch-category info
    const courseBatchMap = new Map<string, Array<{
      batchId: string;
      batchLabel: string;
      categoryName: string | null;
      isCore: boolean;
    }>>();

    for (const bc of batchCourses) {
      if (!courseBatchMap.has(bc.courseId)) courseBatchMap.set(bc.courseId, []);
      const label = `${bc.batch.program} ${bc.batch.branch} Sem-${bc.batch.semester}${bc.batch.section ? ' ' + bc.batch.section : ''}`;
      courseBatchMap.get(bc.courseId)!.push({
        batchId: bc.batchId,
        batchLabel: label,
        categoryName: bc.category?.categoryName || null,
        isCore: isCoreCategory(bc.category?.categoryName),
      });
    }

    const errors: SlotValidationError[] = [];

    // Group assignments by slot number
    const slotGroups = new Map<number, typeof config.assignments>();
    for (const a of config.assignments) {
      if (!slotGroups.has(a.slotNumber)) slotGroups.set(a.slotNumber, []);
      slotGroups.get(a.slotNumber)!.push(a);
    }

    // Validate each slot
    for (const [slotNumber, assignments] of slotGroups) {
      for (let i = 0; i < assignments.length; i++) {
        for (let j = i + 1; j < assignments.length; j++) {
          const courseA = assignments[i];
          const courseB = assignments[j];
          const batchInfoA = courseBatchMap.get(courseA.courseId) || [];
          const batchInfoB = courseBatchMap.get(courseB.courseId) || [];

          for (const infoA of batchInfoA) {
            for (const infoB of batchInfoB) {
              if (infoA.batchId !== infoB.batchId) continue;

              // Rule A: Two core courses from same batch
              if (infoA.isCore && infoB.isCore) {
                errors.push({
                  rule: 'A',
                  slotNumber,
                  message: `Two core courses from ${infoA.batchLabel} in Slot-${slotNumber}: ${courseA.course.courseCode} (${infoA.categoryName}) and ${courseB.course.courseCode} (${infoB.categoryName})`,
                  courses: [courseA.course.courseCode, courseB.course.courseCode],
                });
              }

              // Rule C: Core + elective from same batch
              if ((infoA.isCore && !infoB.isCore) || (!infoA.isCore && infoB.isCore)) {
                const coreCourse = infoA.isCore ? courseA : courseB;
                const electCourse = infoA.isCore ? courseB : courseA;
                const electInfo = infoA.isCore ? infoB : infoA;
                errors.push({
                  rule: 'C',
                  slotNumber,
                  message: `Core course ${coreCourse.course.courseCode} and elective ${electCourse.course.courseCode} (${electInfo.categoryName}) from ${infoA.batchLabel} in Slot-${slotNumber}`,
                  courses: [coreCourse.course.courseCode, electCourse.course.courseCode],
                });
              }
              // Rule B: Two electives same batch → ALLOWED
            }
          }
        }
      }
    }

    // Faculty conflict: teaching two courses in same slot
    const facultyCourses = await prisma.facultyCourse.findMany({
      include: { faculty: true, course: true },
    });
    const courseToFacultyIds = new Map<string, string[]>();
    const facultyIdToCode = new Map<string, string>();
    for (const fc of facultyCourses) {
      if (!courseToFacultyIds.has(fc.courseId)) courseToFacultyIds.set(fc.courseId, []);
      courseToFacultyIds.get(fc.courseId)!.push(fc.facultyId);
      facultyIdToCode.set(fc.facultyId, fc.faculty.facultyCode);
    }

    for (const [slotNumber, assignments] of slotGroups) {
      const facultyInSlot = new Map<string, string[]>();
      for (const a of assignments) {
        const facIds = courseToFacultyIds.get(a.courseId) || [];
        for (const fId of facIds) {
          if (!facultyInSlot.has(fId)) facultyInSlot.set(fId, []);
          facultyInSlot.get(fId)!.push(a.course.courseCode);
        }
      }

      for (const [facId, courses] of facultyInSlot) {
        if (courses.length > 1) {
          errors.push({
            rule: 'Faculty',
            slotNumber,
            message: `Faculty ${facultyIdToCode.get(facId) || facId} teaches ${courses.length} courses in Slot-${slotNumber}: ${courses.join(', ')}. These would be simultaneous.`,
            courses,
          });
        }
      }
    }

    return successResponse({
      valid: errors.length === 0,
      errors,
      totalAssigned: config.assignments.length,
    });
  } catch (e) {
    console.error('Course slot validate error:', e);
    return errorResponse('Validation failed: ' + (e instanceof Error ? e.message : 'Unknown error'), 500);
  }
}
