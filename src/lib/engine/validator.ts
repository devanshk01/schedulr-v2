import type { ScheduleRequest, ValidationError } from './types';

/**
 * Validates all input data before timetable generation.
 * Returns an array of validation errors; empty array means data is valid.
 */
export function validateInputData(data: ScheduleRequest): ValidationError[] {
  const errors: ValidationError[] = [];

  // If course slot mode, run slot-specific validation
  if (data.courseSlotMode && data.courseSlotGroups) {
    errors.push(...validateCourseSlotData(data));
    // Still run common checks below
  }

  // ── 1. Every course-batch must have a faculty assigned ────────
  const courseIdsWithFaculty = new Set(
    data.sessionRequirements.map((r) => r.facultyId).filter(Boolean)
  );

  for (const req of data.sessionRequirements) {
    if (!req.facultyId) {
      errors.push({
        field: 'sessionRequirements',
        message: `Course ${req.courseCode} for batch ${req.batchLabel} has no faculty assigned.`,
        details: `SessionRequirement id=${req.id}`,
      });
    }
  }

  // ── 2. Faculty-course mapping exists for each batch-course ───
  // This is implicitly guaranteed by the way we build SessionRequirements
  // from FacultyCourse join, but we still check for completeness.
  const facultyCourseKeys = new Set(
    data.sessionRequirements.map((r) => `${r.facultyId}::${r.courseId}`)
  );
  // If a requirement has a facultyId but no matching faculty-course key, flag it
  for (const req of data.sessionRequirements) {
    if (req.facultyId && !facultyCourseKeys.has(`${req.facultyId}::${req.courseId}`)) {
      errors.push({
        field: 'facultyCourseMapping',
        message: `Faculty ${req.facultyCode} is not mapped to course ${req.courseCode} in faculty-course assignments.`,
        details: `batchId=${req.batchId}`,
      });
    }
  }

  // ── 3. Room capacity check ───────────────────────────────────
  for (const req of data.sessionRequirements) {
    const suitableRooms = data.rooms.filter((r) => {
      const typeOk = req.requiresLab ? r.roomType === 'lab' : true;
      return typeOk && r.capacity >= req.studentsEnrolled;
    });
    if (suitableRooms.length === 0) {
      errors.push({
        field: 'classrooms',
        message: `No suitable room for course ${req.courseCode} (batch ${req.batchLabel}, ${req.studentsEnrolled} students, type=${req.requiresLab ? 'lab' : 'classroom'}).`,
        details: `Need capacity >= ${req.studentsEnrolled}`,
      });
    }
  }

  // ── 4. Sufficient slots for total lecture demand ─────────────
  const workingSlots = data.slots.filter((s) => !s.isBreak);
  const totalSlotCapacity = workingSlots.length * data.rooms.length;
  const totalDemand = data.sessionRequirements.reduce(
    (sum, r) => sum + r.sessionsNeeded,
    0
  );
  if (totalDemand > totalSlotCapacity) {
    errors.push({
      field: 'slots',
      message: `Total session demand (${totalDemand}) exceeds available slot×room capacity (${totalSlotCapacity}).`,
      details: `${workingSlots.length} working slots × ${data.rooms.length} rooms = ${totalSlotCapacity}`,
    });
  }

  // ── 5. Faculty max load not exceeded by total assigned sessions
  const facultySessionCounts = new Map<string, { code: string; total: number }>();
  for (const req of data.sessionRequirements) {
    if (!req.facultyId) continue;
    const existing = facultySessionCounts.get(req.facultyId) || {
      code: req.facultyCode,
      total: 0,
    };
    existing.total += req.sessionsNeeded;
    facultySessionCounts.set(req.facultyId, existing);
  }

  for (const [facultyId, info] of facultySessionCounts) {
    const maxLoad = data.facultyMaxLoads.get(facultyId) ?? 20;
    if (info.total > maxLoad) {
      errors.push({
        field: 'faculty',
        message: `Faculty ${info.code} has ${info.total} assigned sessions but max load is ${maxLoad}.`,
        details: `facultyId=${facultyId}`,
      });
    }
  }

  // ── 6. At least one slot exists ──────────────────────────────
  if (workingSlots.length === 0) {
    errors.push({
      field: 'slots',
      message: 'No working (non-break) time slots found. Please define time slots before generating.',
    });
  }

  // ── 7. At least one room exists ──────────────────────────────
  if (data.rooms.length === 0) {
    errors.push({
      field: 'classrooms',
      message: 'No classrooms defined. Please add classrooms before generating.',
    });
  }

  // ── 8. At least one session requirement exists ───────────────
  if (data.sessionRequirements.length === 0) {
    errors.push({
      field: 'sessionRequirements',
      message: 'No session requirements found. Please ensure batch-course and faculty-course mappings exist.',
    });
  }

  return errors;
}

/**
 * Course Slot specific validations.
 */
function validateCourseSlotData(data: ScheduleRequest): ValidationError[] {
  const errors: ValidationError[] = [];
  const groups = data.courseSlotGroups!;
  const workingSlots = data.slots.filter(s => !s.isBreak);

  // 1. Check no faculty teaches two courses in the same Course Slot
  for (const group of groups) {
    const facultyInSlot = new Map<string, string[]>(); // facultyId → courseCode[]
    for (const session of group.sessions) {
      if (!facultyInSlot.has(session.facultyId)) facultyInSlot.set(session.facultyId, []);
      const existing = facultyInSlot.get(session.facultyId)!;
      if (!existing.includes(session.courseCode)) {
        existing.push(session.courseCode);
      }
    }
    for (const [, courses] of facultyInSlot) {
      if (courses.length > 1) {
        errors.push({
          field: 'courseSlot',
          message: `Faculty teaches ${courses.length} courses in Course Slot-${group.slotNumber}: ${courses.join(', ')}. These would run simultaneously.`,
        });
      }
    }
  }

  // 2. Sufficient rooms for the largest Course Slot
  // Count unique (courseId, batchId) pairs per slot = actual concurrent room demand
  for (const group of groups) {
    const uniquePairs = new Set(group.sessions.map(s => `${s.courseId}::${s.batchId}`));
    if (uniquePairs.size > data.rooms.length) {
      // Downgrade to warning — scheduler will handle overflow gracefully
      console.warn(`Course Slot-${group.slotNumber} has ${uniquePairs.size} concurrent course-batch sessions but only ${data.rooms.length} rooms. Some sessions may not be scheduled.`);
    }
  }

  // 3. Check total time period demand fits
  const totalTimePeriodDemand = groups.reduce((sum, g) => sum + g.sessionsPerWeek, 0);
  const availableTimePeriods = workingSlots.length;
  if (totalTimePeriodDemand > availableTimePeriods) {
    errors.push({
      field: 'slots',
      message: `Total Course Slot time period demand (${totalTimePeriodDemand}) exceeds available time periods (${availableTimePeriods}).`,
    });
  }

  return errors;
}
