import type { ScheduleAssignment, SoftConstraintConfig, TimeSlot } from './types';

/**
 * Calculate a quality score from 0–100 based on soft constraint satisfaction.
 * Higher = better.
 */
export function calculateQualityScore(
  assignments: ScheduleAssignment[],
  weights: SoftConstraintConfig,
  slots: TimeSlot[],
  slotOrder: Map<string, number>,
): number {
  const penalty = computePenalty(assignments, weights, slots, slotOrder);
  // Normalize: 0 penalty → 100 score, higher penalty → lower score
  const maxExpectedPenalty = assignments.length * 5; // rough upper bound
  const normalized = Math.max(0, 100 - (penalty / Math.max(maxExpectedPenalty, 1)) * 100);
  return Math.round(normalized * 10) / 10;
}

/**
 * Compute total weighted penalty for all soft constraints.
 * Lower = better.
 */
export function computePenalty(
  assignments: ScheduleAssignment[],
  weights: SoftConstraintConfig,
  slots: TimeSlot[],
  slotOrder: Map<string, number>,
): number {
  let total = 0;

  total += weights.minimizeFacultyIdleGaps * penaltyFacultyIdleGaps(assignments, slotOrder);
  total += weights.avoidFirstLastSlot * penaltyFirstLastSlot(assignments, slotOrder, slots);
  total += weights.distributeSessionsAcrossDays * penaltyDistribution(assignments);
  total += weights.minimizeRoomChanges * penaltyRoomChanges(assignments);
  total += weights.avoidExcessiveConsecutive * penaltyConsecutiveBatch(assignments, slotOrder);
  total += weights.balanceFacultyWorkload * penaltyWorkloadBalance(assignments);
  total += weights.sameCategorySameSlot * penaltyCategorySlot(assignments);

  return total;
}

// ─── Individual penalty functions ─────────────────────────────

/** SC-2: Minimize idle gaps between faculty sessions on each day */
function penaltyFacultyIdleGaps(
  assignments: ScheduleAssignment[],
  slotOrder: Map<string, number>,
): number {
  const facultyDays = new Map<string, number[]>();

  for (const a of assignments) {
    const key = `${a.facultyId}::${a.dayOfWeek}`;
    if (!facultyDays.has(key)) facultyDays.set(key, []);
    facultyDays.get(key)!.push(slotOrder.get(a.slotId) ?? 0);
  }

  let penalty = 0;
  for (const [, orders] of facultyDays) {
    if (orders.length < 2) continue;
    orders.sort((a, b) => a - b);
    for (let i = 1; i < orders.length; i++) {
      const gap = orders[i] - orders[i - 1] - 1;
      if (gap > 0) penalty += gap;
    }
  }
  return penalty;
}

/** SC-3: Avoid first and last slot of the day */
function penaltyFirstLastSlot(
  assignments: ScheduleAssignment[],
  slotOrder: Map<string, number>,
  slots: TimeSlot[],
): number {
  // Find first and last order per day
  const dayBounds = new Map<string, { min: number; max: number }>();
  for (const s of slots) {
    if (s.isBreak) continue;
    const ord = slotOrder.get(s.id) ?? 0;
    const existing = dayBounds.get(s.dayOfWeek);
    if (!existing) {
      dayBounds.set(s.dayOfWeek, { min: ord, max: ord });
    } else {
      existing.min = Math.min(existing.min, ord);
      existing.max = Math.max(existing.max, ord);
    }
  }

  let penalty = 0;
  for (const a of assignments) {
    const ord = slotOrder.get(a.slotId) ?? 0;
    const bounds = dayBounds.get(a.dayOfWeek);
    if (bounds && (ord === bounds.min || ord === bounds.max)) {
      penalty += 1;
    }
  }
  return penalty;
}

/** SC-4: Distribute sessions of same course across different days */
function penaltyDistribution(assignments: ScheduleAssignment[]): number {
  const courseBatchDays = new Map<string, Map<string, number>>();

  for (const a of assignments) {
    const key = `${a.courseId}::${a.batchId}`;
    if (!courseBatchDays.has(key)) courseBatchDays.set(key, new Map());
    const dayMap = courseBatchDays.get(key)!;
    dayMap.set(a.dayOfWeek, (dayMap.get(a.dayOfWeek) || 0) + 1);
  }

  let penalty = 0;
  for (const [, dayMap] of courseBatchDays) {
    for (const [, count] of dayMap) {
      if (count > 1) penalty += (count - 1) * 2; // penalize multiple sessions on same day
    }
  }
  return penalty;
}

/** SC-6: Minimize room changes for a batch within a day */
function penaltyRoomChanges(assignments: ScheduleAssignment[]): number {
  const batchDayRooms = new Map<string, Set<string>>();

  for (const a of assignments) {
    const key = `${a.batchId}::${a.dayOfWeek}`;
    if (!batchDayRooms.has(key)) batchDayRooms.set(key, new Set());
    batchDayRooms.get(key)!.add(a.classroomId);
  }

  let penalty = 0;
  for (const [, rooms] of batchDayRooms) {
    if (rooms.size > 1) penalty += rooms.size - 1;
  }
  return penalty;
}

/** SC-7: Avoid excessive consecutive periods for batches */
function penaltyConsecutiveBatch(
  assignments: ScheduleAssignment[],
  slotOrder: Map<string, number>,
): number {
  const batchDays = new Map<string, number[]>();

  for (const a of assignments) {
    const key = `${a.batchId}::${a.dayOfWeek}`;
    if (!batchDays.has(key)) batchDays.set(key, []);
    batchDays.get(key)!.push(slotOrder.get(a.slotId) ?? 0);
  }

  let penalty = 0;
  for (const [, orders] of batchDays) {
    orders.sort((a, b) => a - b);
    let consecutiveCount = 1;
    for (let i = 1; i < orders.length; i++) {
      if (orders[i] - orders[i - 1] === 1) {
        consecutiveCount++;
        if (consecutiveCount > 3) penalty += 2; // penalize more than 3 consecutive
      } else {
        consecutiveCount = 1;
      }
    }
  }
  return penalty;
}

/** SC-8: Balance faculty workload across days */
function penaltyWorkloadBalance(assignments: ScheduleAssignment[]): number {
  const facultyDayCounts = new Map<string, Map<string, number>>();

  for (const a of assignments) {
    if (!facultyDayCounts.has(a.facultyId)) facultyDayCounts.set(a.facultyId, new Map());
    const dayMap = facultyDayCounts.get(a.facultyId)!;
    dayMap.set(a.dayOfWeek, (dayMap.get(a.dayOfWeek) || 0) + 1);
  }

  let penalty = 0;
  for (const [, dayMap] of facultyDayCounts) {
    const counts = [...dayMap.values()];
    if (counts.length < 2) continue;
    const avg = counts.reduce((s, c) => s + c, 0) / counts.length;
    for (const c of counts) {
      penalty += Math.abs(c - avg) * 0.5;
    }
  }
  return penalty;
}

/** SC-1: Same category courses should be in same slots */
function penaltyCategorySlot(assignments: ScheduleAssignment[]): number {
  const categorySlots = new Map<string, Set<string>>();

  for (const a of assignments) {
    if (!a.categoryName) continue;
    if (!categorySlots.has(a.categoryName)) categorySlots.set(a.categoryName, new Set());
    categorySlots.get(a.categoryName)!.add(a.slotName);
  }

  let penalty = 0;
  for (const [, slotSet] of categorySlots) {
    // More unique slots = worse (we want same-category in same slots)
    if (slotSet.size > 1) penalty += (slotSet.size - 1) * 0.5;
  }
  return penalty;
}
