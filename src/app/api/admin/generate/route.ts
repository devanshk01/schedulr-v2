import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';
import { generateSchedule } from '@/lib/engine/scheduler';
import { validateInputData } from '@/lib/engine/validator';
import type { ScheduleRequest, SessionRequirement, SoftConstraintConfig, CourseSlotGroup } from '@/lib/engine/types';
import { DEFAULT_SOFT_WEIGHTS, CONSTRAINT_KEY_MAP } from '@/lib/engine/types';

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const { name, academicTerm, softWeights: customWeights } = await req.json();
    if (!name?.trim()) return errorResponse('Timetable name is required', 400);
    if (!academicTerm?.trim()) return errorResponse('Academic term is required', 400);

    // Load all data from DB
    const [slots, rooms, batches, courses, faculty, batchCourses, facultyCourses,
      facultyUnavail, roomUnavail, dbWeights] = await Promise.all([
      prisma.slot.findMany(),
      prisma.classroom.findMany(),
      prisma.batch.findMany(),
      prisma.course.findMany(),
      prisma.faculty.findMany(),
      prisma.batchCourse.findMany({ include: { batch: true, course: true, category: true } }),
      prisma.facultyCourse.findMany({ include: { faculty: true, course: true } }),
      prisma.facultyUnavailability.findMany(),
      prisma.roomUnavailability.findMany(),
      prisma.softConstraintWeight.findMany(),
    ]);

    // Build faculty-course eligibility lookup: courseId → facultyIds
    const courseToFaculty = new Map<string, string[]>();
    for (const fc of facultyCourses) {
      if (!courseToFaculty.has(fc.courseId)) courseToFaculty.set(fc.courseId, []);
      courseToFaculty.get(fc.courseId)!.push(fc.facultyId);
    }

    // Build faculty lookup
    const facultyMap = new Map(faculty.map(f => [f.id, f]));

    // Build session requirements from batch-course assignments
    const sessionRequirements: SessionRequirement[] = [];
    const validationErrors: string[] = [];

    for (const bc of batchCourses) {
      const eligibleFaculty = courseToFaculty.get(bc.courseId);
      if (!eligibleFaculty || eligibleFaculty.length === 0) {
        validationErrors.push(`No faculty assigned to course ${bc.course.courseCode} (${bc.course.courseName}) for batch ${bc.batch.program} ${bc.batch.branch} Sem-${bc.batch.semester}${bc.batch.section ? ' ' + bc.batch.section : ''}`);
        continue;
      }

      const batchLabel = `${bc.batch.program} ${bc.batch.branch} Sem-${bc.batch.semester}${bc.batch.section ? ' ' + bc.batch.section : ''}`;
      const enrolled = bc.studentsEnrolled || bc.batch.strength || 0;

      // Create lecture sessions (L in L-T-P-C)
      if (bc.course.lectures > 0) {
        const facId = eligibleFaculty[0]; // primary faculty
        const fac = facultyMap.get(facId);
        sessionRequirements.push({
          id: `${bc.id}-L`,
          courseId: bc.courseId,
          courseCode: bc.course.courseCode,
          courseName: bc.course.courseName,
          batchId: bc.batchId,
          batchLabel,
          facultyId: facId,
          facultyCode: fac?.facultyCode || '',
          categoryId: bc.categoryId,
          categoryName: bc.category?.categoryName || null,
          sessionsNeeded: bc.course.lectures,
          sessionType: 'lecture',
          studentsEnrolled: enrolled,
          requiresLab: false,
          isFixed: false,
        });
      }

      // Create tutorial sessions (T)
      if (bc.course.tutorials > 0) {
        const facId = eligibleFaculty[0];
        const fac = facultyMap.get(facId);
        sessionRequirements.push({
          id: `${bc.id}-T`,
          courseId: bc.courseId,
          courseCode: bc.course.courseCode,
          courseName: bc.course.courseName,
          batchId: bc.batchId,
          batchLabel,
          facultyId: facId,
          facultyCode: fac?.facultyCode || '',
          categoryId: bc.categoryId,
          categoryName: bc.category?.categoryName || null,
          sessionsNeeded: bc.course.tutorials,
          sessionType: 'tutorial',
          studentsEnrolled: enrolled,
          requiresLab: false,
          isFixed: false,
        });
      }

      // Create lab sessions (P)
      if (bc.course.labs > 0) {
        const facId = eligibleFaculty[eligibleFaculty.length > 1 ? 1 : 0];
        const fac = facultyMap.get(facId);
        sessionRequirements.push({
          id: `${bc.id}-P`,
          courseId: bc.courseId,
          courseCode: bc.course.courseCode,
          courseName: bc.course.courseName,
          batchId: bc.batchId,
          batchLabel,
          facultyId: facId,
          facultyCode: fac?.facultyCode || '',
          categoryId: bc.categoryId,
          categoryName: bc.category?.categoryName || null,
          sessionsNeeded: bc.course.labs,
          sessionType: 'lab',
          studentsEnrolled: enrolled,
          requiresLab: true,
          isFixed: false,
        });
      }
    }

    if (validationErrors.length > 0) {
      return errorResponse(`Validation failed: ${validationErrors.join('; ')}`, 422);
    }

    if (sessionRequirements.length === 0) {
      return errorResponse('No session requirements found. Please add Batch-Course assignments and Faculty-Course mappings first.', 400);
    }

    // Build soft weights from DB or custom input
    const softWeights: SoftConstraintConfig = { ...DEFAULT_SOFT_WEIGHTS };
    if (customWeights) {
      Object.assign(softWeights, customWeights);
    } else {
      for (const w of dbWeights) {
        const key = CONSTRAINT_KEY_MAP[w.constraintKey];
        if (key && w.isEnabled) softWeights[key] = w.weight;
      }
    }

    // Build faculty max loads
    const facultyMaxLoads = new Map<string, number>();
    for (const f of faculty) {
      facultyMaxLoads.set(f.id, f.maxLoad);
    }

    // ── Course Slot Mode Detection ─────────────────────────────
    const activeSlotConfig = await prisma.courseSlotConfig.findFirst({
      where: { isActive: true },
      include: { assignments: { include: { course: true } } },
    });

    let courseSlotMode = false;
    let courseSlotGroups: CourseSlotGroup[] | undefined;

    if (activeSlotConfig && activeSlotConfig.assignments.length > 0) {
      courseSlotMode = true;
      
      // Build a map of courseId → slotNumber
      const courseToSlotNumber = new Map<string, number>();
      for (const a of activeSlotConfig.assignments) {
        courseToSlotNumber.set(a.courseId, a.slotNumber);
      }

      // Group session requirements by slot number
      const slotSessionsMap = new Map<number, SessionRequirement[]>();
      const slotCourseIds = new Map<number, Set<string>>();

      for (const req of sessionRequirements) {
        const slotNum = courseToSlotNumber.get(req.courseId);
        if (slotNum === undefined) continue; // course not assigned to any slot
        
        if (!slotSessionsMap.has(slotNum)) slotSessionsMap.set(slotNum, []);
        slotSessionsMap.get(slotNum)!.push(req);
        
        if (!slotCourseIds.has(slotNum)) slotCourseIds.set(slotNum, new Set());
        slotCourseIds.get(slotNum)!.add(req.courseId);
      }

      courseSlotGroups = [];
      for (let s = 1; s <= activeSlotConfig.totalSlots; s++) {
        const sessions = slotSessionsMap.get(s) || [];
        const cIds = slotCourseIds.get(s) || new Set();
        if (sessions.length === 0) continue;

        // sessionsPerWeek = max lectures count across all sessions in this slot
        const sessionsPerWeek = Math.max(
          ...sessions.map(r => r.sessionsNeeded),
          1
        );

        courseSlotGroups.push({
          slotNumber: s,
          courseIds: [...cIds],
          sessionsPerWeek,
          sessions,
        });
      }
    }

    const scheduleRequest: ScheduleRequest = {
      slots: slots.map(s => ({ id: s.id, slotName: s.slotName, dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime, isBreak: s.isBreak })),
      rooms: rooms.map(r => ({ id: r.id, classroomName: r.classroomName, capacity: r.capacity, roomType: r.roomType })),
      sessionRequirements,
      facultyUnavailability: facultyUnavail.map(u => ({ facultyId: u.facultyId, dayOfWeek: u.dayOfWeek, startTime: u.startTime, endTime: u.endTime })),
      roomUnavailability: roomUnavail.map(u => ({ classroomId: u.classroomId, dayOfWeek: u.dayOfWeek, startTime: u.startTime, endTime: u.endTime })),
      facultyMaxLoads,
      softWeights,
      maxHillClimbIterations: 500,
      courseSlotMode,
      courseSlotGroups,
    };

    // Validate inputs
    const validErrs = validateInputData(scheduleRequest);
    if (validErrs.length > 0) {
      return errorResponse(`Pre-generation validation failed: ${validErrs.map(e => e.message).join('; ')}`, 422);
    }

    // Run the engine
    const result = generateSchedule(scheduleRequest);

    // Save to DB
    const timetable = await prisma.timetable.create({
      data: {
        name: name.trim(),
        academicTerm: academicTerm.trim(),
        status: 'draft',
        qualityScore: result.stats.qualityScore,
        totalSessions: result.stats.totalSessions,
        scheduledSessions: result.stats.scheduledSessions,
        unscheduledSessions: result.stats.unscheduledSessions,
        generatedAt: new Date(),
      },
    });

    // Save entries
    if (result.assignments.length > 0) {
      await prisma.timetableEntry.createMany({
        data: result.assignments.map(a => ({
          timetableId: timetable.id,
          courseId: a.courseId,
          facultyId: a.facultyId,
          classroomId: a.classroomId,
          slotId: a.slotId,
          batchId: a.batchId,
          isFixed: a.isFixed,
          sessionType: a.sessionType,
        })),
      });
    }

    // Save conflicts
    if (result.conflicts.length > 0) {
      await prisma.conflictReport.createMany({
        data: result.conflicts.map(c => ({
          timetableId: timetable.id,
          courseCode: c.courseCode,
          courseName: c.courseName,
          batchInfo: c.batchLabel,
          facultyCode: c.facultyCode,
          reason: c.reason,
          severity: c.severity,
        })),
      });
    }

    return successResponse({
      timetableId: timetable.id,
      name: timetable.name,
      stats: result.stats,
      conflicts: result.conflicts,
    }, 201);
  } catch (e) {
    console.error('Generation error:', e);
    return errorResponse('Timetable generation failed: ' + (e instanceof Error ? e.message : 'Unknown error'), 500);
  }
}
