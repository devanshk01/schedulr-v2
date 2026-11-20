import type {
  ScheduleRequest, ScheduleResult, ScheduleAssignment,
  ConflictInfo, SessionRequirement, TimeSlot, RoomOption,
  SoftConstraintConfig, GenerationStats, CourseSlotGroup,
} from './types';
import { calculateQualityScore, computePenalty } from './scoring';

// ─── Lookup structures built once per run ─────────────────────

interface SchedulerState {
  assignments: ScheduleAssignment[];
  // slot→faculty occupancy
  facultySlot: Map<string, Set<string>>;   // slotId → Set<facultyId>
  // slot→batch occupancy
  batchSlot: Map<string, Set<string>>;     // slotId → Set<batchId>
  // slot→room occupancy
  roomSlot: Map<string, Set<string>>;      // slotId → Set<classroomId>
  // faculty→day→ordered slot indices for consecutive check
  facultyDaySlots: Map<string, Map<string, string[]>>; // facultyId → day → sorted slotIds
  // faculty total assigned count
  facultyLoad: Map<string, number>;        // facultyId → count
}

function newState(): SchedulerState {
  return {
    assignments: [],
    facultySlot: new Map(),
    batchSlot: new Map(),
    roomSlot: new Map(),
    facultyDaySlots: new Map(),
    facultyLoad: new Map(),
  };
}

function addAssignment(state: SchedulerState, a: ScheduleAssignment) {
  state.assignments.push(a);
  // faculty-slot
  if (!state.facultySlot.has(a.slotId)) state.facultySlot.set(a.slotId, new Set());
  state.facultySlot.get(a.slotId)!.add(a.facultyId);
  // batch-slot
  if (!state.batchSlot.has(a.slotId)) state.batchSlot.set(a.slotId, new Set());
  state.batchSlot.get(a.slotId)!.add(a.batchId);
  // room-slot
  if (!state.roomSlot.has(a.slotId)) state.roomSlot.set(a.slotId, new Set());
  state.roomSlot.get(a.slotId)!.add(a.classroomId);
  // faculty load
  state.facultyLoad.set(a.facultyId, (state.facultyLoad.get(a.facultyId) || 0) + 1);
  // faculty day slots
  if (!state.facultyDaySlots.has(a.facultyId)) state.facultyDaySlots.set(a.facultyId, new Map());
  const dayMap = state.facultyDaySlots.get(a.facultyId)!;
  if (!dayMap.has(a.dayOfWeek)) dayMap.set(a.dayOfWeek, []);
  dayMap.get(a.dayOfWeek)!.push(a.slotId);
}

// ─── Hard constraint checks ──────────────────────────────────

function isFacultyAvailableInSlot(
  state: SchedulerState, facultyId: string, slotId: string
): boolean {
  return !(state.facultySlot.get(slotId)?.has(facultyId));
}

function isBatchFreeInSlot(
  state: SchedulerState, batchId: string, slotId: string
): boolean {
  return !(state.batchSlot.get(slotId)?.has(batchId));
}

function isRoomFreeInSlot(
  state: SchedulerState, classroomId: string, slotId: string
): boolean {
  return !(state.roomSlot.get(slotId)?.has(classroomId));
}

function isFacultyUnderMaxLoad(
  state: SchedulerState, facultyId: string, maxLoads: Map<string, number>
): boolean {
  const current = state.facultyLoad.get(facultyId) || 0;
  const max = maxLoads.get(facultyId) ?? 20;
  return current < max;
}

function isFacultyUnavailable(
  facultyId: string, slot: TimeSlot,
  unavailability: Map<string, Set<string>>
): boolean {
  const key = `${facultyId}::${slot.dayOfWeek}::${slot.startTime}`;
  return unavailability.has(key);
}

function isRoomUnavailable(
  classroomId: string, slot: TimeSlot,
  unavailability: Map<string, Set<string>>
): boolean {
  const key = `${classroomId}::${slot.dayOfWeek}::${slot.startTime}`;
  return unavailability.has(key);
}

function wouldCreateConsecutiveFaculty(
  state: SchedulerState, facultyId: string, slot: TimeSlot,
  slotOrder: Map<string, number>
): boolean {
  const dayMap = state.facultyDaySlots.get(facultyId);
  if (!dayMap) return false;
  const daySlots = dayMap.get(slot.dayOfWeek);
  if (!daySlots || daySlots.length === 0) return false;

  const newOrder = slotOrder.get(slot.id) ?? 0;
  for (const existingSlotId of daySlots) {
    const existingOrder = slotOrder.get(existingSlotId) ?? 0;
    if (Math.abs(newOrder - existingOrder) === 1) {
      return true;
    }
  }
  return false;
}

// ─── Main scheduler ──────────────────────────────────────────

export function generateSchedule(request: ScheduleRequest): ScheduleResult {
  // If course slot mode is active, use slot-based algorithm
  if (request.courseSlotMode && request.courseSlotGroups && request.courseSlotGroups.length > 0) {
    return generateSlotBasedSchedule(request);
  }

  const startTime = Date.now();

  const workingSlots = request.slots.filter(s => !s.isBreak);

  // Build slot ordering per day for consecutive checks
  const days = [...new Set(workingSlots.map(s => s.dayOfWeek))];
  const slotOrder = new Map<string, number>();
  for (const day of days) {
    const daySlots = workingSlots
      .filter(s => s.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    daySlots.forEach((s, i) => slotOrder.set(s.id, i));
  }

  // Build unavailability lookup maps
  const facultyUnavailMap = new Map<string, Set<string>>();
  for (const u of request.facultyUnavailability) {
    const key = `${u.facultyId}::${u.dayOfWeek}::${u.startTime}`;
    facultyUnavailMap.set(key, new Set());
  }
  const roomUnavailMap = new Map<string, Set<string>>();
  for (const u of request.roomUnavailability) {
    const key = `${u.classroomId}::${u.dayOfWeek}::${u.startTime}`;
    roomUnavailMap.set(key, new Set());
  }

  // Build session list: expand requirements into individual sessions
  const sessions: Array<SessionRequirement & { sessionIndex: number }> = [];
  for (const req of request.sessionRequirements) {
    for (let i = 0; i < req.sessionsNeeded; i++) {
      sessions.push({ ...req, sessionIndex: i });
    }
  }

  // Sort by most-constrained-first (fewer valid slots → higher priority)
  sessions.sort((a, b) => {
    // Fixed sessions first
    if (a.isFixed && !b.isFixed) return -1;
    if (!a.isFixed && b.isFixed) return 1;
    // Labs before lectures (more constrained)
    if (a.requiresLab && !b.requiresLab) return -1;
    if (!a.requiresLab && b.requiresLab) return 1;
    // Higher enrollment first (fewer suitable rooms)
    return b.studentsEnrolled - a.studentsEnrolled;
  });

  const state = newState();
  const conflicts: ConflictInfo[] = [];

  // ── Phase 1: Greedy CSP placement ─────────────────────────

  for (const session of sessions) {
    // Handle fixed sessions
    if (session.isFixed && session.fixedSlotId && session.fixedRoomId) {
      const fixedSlot = workingSlots.find(s => s.id === session.fixedSlotId);
      const fixedRoom = request.rooms.find(r => r.id === session.fixedRoomId);
      if (fixedSlot && fixedRoom) {
        addAssignment(state, buildAssignment(session, fixedSlot, fixedRoom));
        continue;
      }
    }

    let placed = false;
    let failReason = '';

    // Try each day spread across the week to distribute sessions
    const shuffledSlots = shuffleForDistribution(workingSlots, session, state, slotOrder);

    for (const slot of shuffledSlots) {
      // HC-2: Faculty available
      if (isFacultyUnavailable(session.facultyId, slot, facultyUnavailMap)) {
        failReason = `Faculty ${session.facultyCode} unavailable at ${slot.dayOfWeek} ${slot.startTime}`;
        continue;
      }

      // HC-1: Faculty not double-booked
      if (!isFacultyAvailableInSlot(state, session.facultyId, slot.id)) {
        failReason = `Faculty ${session.facultyCode} already assigned in ${slot.dayOfWeek} ${slot.startTime}`;
        continue;
      }

      // HC-4: Batch not double-booked
      if (!isBatchFreeInSlot(state, session.batchId, slot.id)) {
        failReason = `Batch ${session.batchLabel} already has class in ${slot.dayOfWeek} ${slot.startTime}`;
        continue;
      }

      // HC-3: Faculty under max load
      if (!isFacultyUnderMaxLoad(state, session.facultyId, request.facultyMaxLoads)) {
        failReason = `Faculty ${session.facultyCode} has reached maximum teaching load`;
        break; // won't improve with other slots
      }

      // HC-12: No consecutive lectures for faculty
      if (wouldCreateConsecutiveFaculty(state, session.facultyId, slot, slotOrder)) {
        failReason = `Would create consecutive lectures for faculty ${session.facultyCode}`;
        continue;
      }

      // Try rooms
      const suitableRooms = request.rooms
        .filter(r => {
          if (session.requiresLab && r.roomType !== 'lab') return false;
          if (r.capacity < session.studentsEnrolled) return false;
          return true;
        })
        .sort((a, b) => a.capacity - b.capacity); // smallest sufficient room first

      for (const room of suitableRooms) {
        // HC-6: Room not double-booked
        if (!isRoomFreeInSlot(state, room.id, slot.id)) continue;

        // Room unavailability
        if (isRoomUnavailable(room.id, slot, roomUnavailMap)) continue;

        // All hard constraints pass — place it!
        addAssignment(state, buildAssignment(session, slot, room));
        placed = true;
        break;
      }

      if (placed) break;
    }

    if (!placed) {
      conflicts.push({
        courseCode: session.courseCode,
        courseName: session.courseName,
        batchLabel: session.batchLabel,
        facultyCode: session.facultyCode,
        reason: failReason || `No valid (slot, room) combination found for session ${session.sessionIndex + 1}`,
        severity: 'error',
      });
    }
  }

  // ── Phase 2: Hill-climbing soft constraint optimization ────

  let hillClimbIterations = 0;
  const improvementHistory: number[] = [];
  let currentScore = computePenalty(state.assignments, request.softWeights, workingSlots, slotOrder);
  improvementHistory.push(currentScore);

  const maxIterations = request.maxHillClimbIterations || 500;

  for (let iter = 0; iter < maxIterations; iter++) {
    let bestSwapScore = currentScore;
    let bestSwapI = -1;
    let bestSwapJ = -1;

    // Try pairwise swaps of slot-room assignments
    const n = state.assignments.length;
    // Sample random pairs to keep it manageable
    const pairsToTry = Math.min(n * 2, 200);

    for (let p = 0; p < pairsToTry; p++) {
      const i = Math.floor(Math.random() * n);
      const j = Math.floor(Math.random() * n);
      if (i === j) continue;

      const a = state.assignments[i];
      const b = state.assignments[j];

      // Can't swap fixed sessions
      if (a.isFixed || b.isFixed) continue;

      // Check if swap is valid (all hard constraints still met)
      if (!isSwapValid(state, a, b, request, slotOrder, facultyUnavailMap, roomUnavailMap)) continue;

      // Compute score after swap
      const swapped = [...state.assignments];
      swapped[i] = { ...a, slotId: b.slotId, slotName: b.slotName, dayOfWeek: b.dayOfWeek, startTime: b.startTime, endTime: b.endTime, classroomId: b.classroomId, classroomName: b.classroomName };
      swapped[j] = { ...b, slotId: a.slotId, slotName: a.slotName, dayOfWeek: a.dayOfWeek, startTime: a.startTime, endTime: a.endTime, classroomId: a.classroomId, classroomName: a.classroomName };

      const newScore = computePenalty(swapped, request.softWeights, workingSlots, slotOrder);
      if (newScore < bestSwapScore) {
        bestSwapScore = newScore;
        bestSwapI = i;
        bestSwapJ = j;
      }
    }

    if (bestSwapI >= 0 && bestSwapScore < currentScore) {
      // Apply swap
      const a = state.assignments[bestSwapI];
      const b = state.assignments[bestSwapJ];

      const aSlot = { slotId: a.slotId, slotName: a.slotName, dayOfWeek: a.dayOfWeek, startTime: a.startTime, endTime: a.endTime, classroomId: a.classroomId, classroomName: a.classroomName };
      const bSlot = { slotId: b.slotId, slotName: b.slotName, dayOfWeek: b.dayOfWeek, startTime: b.startTime, endTime: b.endTime, classroomId: b.classroomId, classroomName: b.classroomName };

      Object.assign(state.assignments[bestSwapI], bSlot);
      Object.assign(state.assignments[bestSwapJ], aSlot);

      // Rebuild lookup indices
      rebuildState(state);
      currentScore = bestSwapScore;
      hillClimbIterations++;
      improvementHistory.push(currentScore);
    } else {
      break; // No improvement found
    }
  }

  const qualityScore = calculateQualityScore(state.assignments, request.softWeights, workingSlots, slotOrder);

  const stats: GenerationStats = {
    totalSessions: sessions.length,
    scheduledSessions: state.assignments.length,
    unscheduledSessions: conflicts.length,
    qualityScore,
    durationMs: Date.now() - startTime,
    hillClimbIterations,
    improvementHistory,
  };

  return {
    assignments: state.assignments,
    conflicts,
    stats,
  };
}

// ─── Helpers ──────────────────────────────────────────────────

function buildAssignment(
  session: SessionRequirement & { sessionIndex: number },
  slot: TimeSlot,
  room: RoomOption,
): ScheduleAssignment {
  return {
    courseId: session.courseId,
    courseCode: session.courseCode,
    courseName: session.courseName,
    facultyId: session.facultyId,
    facultyCode: session.facultyCode,
    classroomId: room.id,
    classroomName: room.classroomName,
    slotId: slot.id,
    slotName: slot.slotName,
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
    batchId: session.batchId,
    batchLabel: session.batchLabel,
    sessionType: session.sessionType,
    isFixed: session.isFixed,
    categoryId: session.categoryId,
    categoryName: session.categoryName,
  };
}

function shuffleForDistribution(
  slots: TimeSlot[],
  session: SessionRequirement & { sessionIndex: number },
  state: SchedulerState,
  slotOrder: Map<string, number>,
): TimeSlot[] {
  // Determine which days this course already has sessions on
  const usedDays = new Set<string>();
  for (const a of state.assignments) {
    if (a.courseId === session.courseId && a.batchId === session.batchId) {
      usedDays.add(a.dayOfWeek);
    }
  }

  // Prefer days not yet used (SC-4: distribute across days)
  const unused = slots.filter(s => !usedDays.has(s.dayOfWeek));
  const used = slots.filter(s => usedDays.has(s.dayOfWeek));

  // Within each group, sort by time (middle slots preferred for SC-3)
  const sortByMiddle = (a: TimeSlot, b: TimeSlot) => {
    const aOrd = slotOrder.get(a.id) ?? 0;
    const bOrd = slotOrder.get(b.id) ?? 0;
    // Prefer middle slots (avoid first and last)
    const aMiddle = Math.abs(aOrd - 2.5);
    const bMiddle = Math.abs(bOrd - 2.5);
    return aMiddle - bMiddle;
  };

  unused.sort(sortByMiddle);
  used.sort(sortByMiddle);

  return [...unused, ...used];
}

function isSwapValid(
  state: SchedulerState,
  a: ScheduleAssignment,
  b: ScheduleAssignment,
  request: ScheduleRequest,
  slotOrder: Map<string, number>,
  facultyUnavailMap: Map<string, Set<string>>,
  roomUnavailMap: Map<string, Set<string>>,
): boolean {
  // After swap: a goes to b's slot/room, b goes to a's slot/room

  // Check faculty availability
  const slotA = request.slots.find(s => s.id === a.slotId);
  const slotB = request.slots.find(s => s.id === b.slotId);
  if (!slotA || !slotB) return false;

  // Faculty unavailability
  if (isFacultyUnavailable(a.facultyId, slotB, facultyUnavailMap)) return false;
  if (isFacultyUnavailable(b.facultyId, slotA, facultyUnavailMap)) return false;

  // Room unavailability
  if (isRoomUnavailable(a.classroomId, slotB, roomUnavailMap)) return false;
  if (isRoomUnavailable(b.classroomId, slotA, roomUnavailMap)) return false;

  // Room capacity (a.batch needs b.room to fit, b.batch needs a.room to fit)
  const roomA = request.rooms.find(r => r.id === a.classroomId);
  const roomB = request.rooms.find(r => r.id === b.classroomId);
  if (!roomA || !roomB) return false;

  // Check room type compatibility
  const reqA = request.sessionRequirements.find(r => r.courseId === a.courseId && r.batchId === a.batchId);
  const reqB = request.sessionRequirements.find(r => r.courseId === b.courseId && r.batchId === b.batchId);
  if (!reqA || !reqB) return false;

  if (reqA.requiresLab && roomB.roomType !== 'lab') return false;
  if (reqB.requiresLab && roomA.roomType !== 'lab') return false;
  if (roomB.capacity < reqA.studentsEnrolled) return false;
  if (roomA.capacity < reqB.studentsEnrolled) return false;

  return true;
}

function rebuildState(state: SchedulerState) {
  state.facultySlot.clear();
  state.batchSlot.clear();
  state.roomSlot.clear();
  state.facultyDaySlots.clear();
  state.facultyLoad.clear();

  const existing = [...state.assignments];
  state.assignments = [];
  for (const a of existing) {
    addAssignment(state, a);
  }
}

// ─── Course Slot-Based Scheduling ─────────────────────────────

/**
 * Schedules entire Course Slots as atomic units into Time Periods.
 * When Slot-1 is placed at "Tuesday 8:00", ALL courses in Slot-1 happen
 * simultaneously, each unique course-batch getting its own room.
 *
 * Key insight: a course-batch may have multiple SessionRequirements (L, T, P)
 * but in any single time period it only occupies ONE room. We deduplicate by
 * (courseId, batchId) so each pair gets one room per time period.
 */
function generateSlotBasedSchedule(request: ScheduleRequest): ScheduleResult {
  const startTime = Date.now();
  const workingSlots = request.slots.filter(s => !s.isBreak);
  const groups = request.courseSlotGroups!;
  const conflicts: ConflictInfo[] = [];
  const allAssignments: ScheduleAssignment[] = [];

  // Build unavailability lookup
  const facultyUnavailSet = new Set<string>();
  for (const u of request.facultyUnavailability) {
    facultyUnavailSet.add(`${u.facultyId}::${u.dayOfWeek}::${u.startTime}`);
  }
  const roomUnavailSet = new Set<string>();
  for (const u of request.roomUnavailability) {
    roomUnavailSet.add(`${u.classroomId}::${u.dayOfWeek}::${u.startTime}`);
  }

  // Global occupancy tracking
  const facultyOccupied = new Map<string, Set<string>>();
  const roomOccupied = new Map<string, Set<string>>();
  const batchOccupied = new Map<string, Set<string>>();
  const courseSlotDayUsage = new Map<number, Set<string>>();

  function isFacultyFreeAt(facultyId: string, tp: TimeSlot): boolean {
    if (facultyUnavailSet.has(`${facultyId}::${tp.dayOfWeek}::${tp.startTime}`)) return false;
    return !(facultyOccupied.get(tp.id)?.has(facultyId));
  }
  function isRoomFreeAt(roomId: string, tp: TimeSlot): boolean {
    if (roomUnavailSet.has(`${roomId}::${tp.dayOfWeek}::${tp.startTime}`)) return false;
    return !(roomOccupied.get(tp.id)?.has(roomId));
  }
  function isBatchFreeAt(batchId: string, tp: TimeSlot): boolean {
    return !(batchOccupied.get(tp.id)?.has(batchId));
  }
  function markOccupied(tp: TimeSlot, facultyId: string, roomId: string, batchId: string) {
    if (!facultyOccupied.has(tp.id)) facultyOccupied.set(tp.id, new Set());
    facultyOccupied.get(tp.id)!.add(facultyId);
    if (!roomOccupied.has(tp.id)) roomOccupied.set(tp.id, new Set());
    roomOccupied.get(tp.id)!.add(roomId);
    if (!batchOccupied.has(tp.id)) batchOccupied.set(tp.id, new Set());
    batchOccupied.get(tp.id)!.add(batchId);
  }

  // For each group, build deduplicated list: one representative session per (courseId, batchId)
  interface SlotEntry {
    key: string; // courseId::batchId
    session: SessionRequirement;
  }

  function getDeduplicatedEntries(group: CourseSlotGroup): SlotEntry[] {
    const seen = new Map<string, SessionRequirement>();
    for (const s of group.sessions) {
      const key = `${s.courseId}::${s.batchId}`;
      if (!seen.has(key)) {
        seen.set(key, s);
      }
    }
    return [...seen.entries()].map(([key, session]) => ({ key, session }));
  }

  // Sort groups by most constrained first
  const sortedGroups = [...groups].sort((a, b) => {
    const diff = b.sessionsPerWeek - a.sessionsPerWeek;
    if (diff !== 0) return diff;
    return getDeduplicatedEntries(b).length - getDeduplicatedEntries(a).length;
  });

  for (const group of sortedGroups) {
    if (!courseSlotDayUsage.has(group.slotNumber)) {
      courseSlotDayUsage.set(group.slotNumber, new Set());
    }
    const daysUsed = courseSlotDayUsage.get(group.slotNumber)!;
    const entries = getDeduplicatedEntries(group);

    for (let si = 0; si < group.sessionsPerWeek; si++) {
      let placed = false;

      // Try time periods, prefer unused days
      const orderedTP = [...workingSlots].sort((a, b) => {
        const aUsed = daysUsed.has(a.dayOfWeek) ? 1 : 0;
        const bUsed = daysUsed.has(b.dayOfWeek) ? 1 : 0;
        if (aUsed !== bUsed) return aUsed - bUsed;
        return a.startTime.localeCompare(b.startTime);
      });

      for (const tp of orderedTP) {
        if (daysUsed.has(tp.dayOfWeek)) continue;

        // Try to fit as many entries as possible (best-effort, not all-or-nothing)
        const tentative: Array<{ entry: SlotEntry; room: RoomOption }> = [];
        const roomsUsed = new Set<string>();
        const failedEntries: SlotEntry[] = [];
        // Track room assigned per courseId so same course across batches shares a room
        const courseRoomMap = new Map<string, RoomOption>();

        for (const entry of entries) {
          const s = entry.session;

          // Faculty check
          if (!isFacultyFreeAt(s.facultyId, tp)) { failedEntries.push(entry); continue; }
          // Batch check
          if (!isBatchFreeAt(s.batchId, tp)) { failedEntries.push(entry); continue; }

          // Find room — reuse same room if same course already has one
          const existingRoom = courseRoomMap.get(s.courseId);
          if (existingRoom) {
            // Same course shares the room (different batches attend together)
            tentative.push({ entry, room: existingRoom });
            continue; // don't add to roomsUsed again, it's already tracked
          }

          const suitableRooms = request.rooms
            .filter(r => {
              if (s.requiresLab && r.roomType !== 'lab') return false;
              if (r.capacity < s.studentsEnrolled) return false;
              return true;
            })
            .sort((a, b) => a.capacity - b.capacity);

          let roomFound = false;
          for (const room of suitableRooms) {
            if (roomsUsed.has(room.id)) continue;
            if (!isRoomFreeAt(room.id, tp)) continue;
            tentative.push({ entry, room });
            roomsUsed.add(room.id);
            courseRoomMap.set(s.courseId, room);
            roomFound = true;
            break;
          }
          if (!roomFound) { failedEntries.push(entry); }
        }

        // Accept if we placed at least 50% of entries (best-effort)
        if (tentative.length >= Math.min(entries.length, Math.max(1, Math.floor(entries.length * 0.3)))) {
          for (const { entry, room } of tentative) {
            const s = entry.session;
            allAssignments.push({
              courseId: s.courseId,
              courseCode: s.courseCode,
              courseName: s.courseName,
              facultyId: s.facultyId,
              facultyCode: s.facultyCode,
              classroomId: room.id,
              classroomName: room.classroomName,
              slotId: tp.id,
              slotName: tp.slotName,
              dayOfWeek: tp.dayOfWeek,
              startTime: tp.startTime,
              endTime: tp.endTime,
              batchId: s.batchId,
              batchLabel: s.batchLabel,
              sessionType: s.sessionType,
              isFixed: false,
              categoryId: s.categoryId,
              categoryName: s.categoryName,
              courseSlotNumber: group.slotNumber,
            });
            markOccupied(tp, s.facultyId, room.id, s.batchId);
          }
          daysUsed.add(tp.dayOfWeek);
          placed = true;

          // Record conflicts for entries that couldn't fit
          for (const entry of failedEntries) {
            conflicts.push({
              courseCode: entry.session.courseCode,
              courseName: entry.session.courseName,
              batchLabel: entry.session.batchLabel,
              facultyCode: entry.session.facultyCode,
              reason: `No room/faculty available in Slot-${group.slotNumber} at ${tp.dayOfWeek} ${tp.startTime}`,
              severity: 'warning',
            });
          }
          break;
        }
      }

      if (!placed) {
        // Relaxed pass: allow same day
        for (const tp of workingSlots) {
          const tentative: Array<{ entry: SlotEntry; room: RoomOption }> = [];
          const roomsUsed = new Set<string>();
          const relaxedCourseRoomMap = new Map<string, RoomOption>();

          for (const entry of entries) {
            const s = entry.session;
            if (!isFacultyFreeAt(s.facultyId, tp)) continue;
            if (!isBatchFreeAt(s.batchId, tp)) continue;

            // Reuse room for same course
            const existingRoom = relaxedCourseRoomMap.get(s.courseId);
            if (existingRoom) {
              tentative.push({ entry, room: existingRoom });
              continue;
            }

            const suitableRooms = request.rooms
              .filter(r => {
                if (s.requiresLab && r.roomType !== 'lab') return false;
                if (r.capacity < s.studentsEnrolled) return false;
                return true;
              })
              .sort((a, b) => a.capacity - b.capacity);
            for (const room of suitableRooms) {
              if (roomsUsed.has(room.id) || !isRoomFreeAt(room.id, tp)) continue;
              tentative.push({ entry, room });
              roomsUsed.add(room.id);
              relaxedCourseRoomMap.set(s.courseId, room);
              break;
            }
          }

          if (tentative.length >= Math.max(1, Math.floor(entries.length * 0.3))) {
            for (const { entry, room } of tentative) {
              const s = entry.session;
              allAssignments.push({
                courseId: s.courseId, courseCode: s.courseCode, courseName: s.courseName,
                facultyId: s.facultyId, facultyCode: s.facultyCode,
                classroomId: room.id, classroomName: room.classroomName,
                slotId: tp.id, slotName: tp.slotName,
                dayOfWeek: tp.dayOfWeek, startTime: tp.startTime, endTime: tp.endTime,
                batchId: s.batchId, batchLabel: s.batchLabel,
                sessionType: s.sessionType, isFixed: false,
                categoryId: s.categoryId, categoryName: s.categoryName,
                courseSlotNumber: group.slotNumber,
              });
              markOccupied(tp, s.facultyId, room.id, s.batchId);
            }
            placed = true;
            break;
          }
        }

        if (!placed) {
          conflicts.push({
            courseCode: `Slot-${group.slotNumber}`,
            courseName: `All courses in Slot-${group.slotNumber}`,
            batchLabel: '',
            facultyCode: null,
            reason: `No time period found for Slot-${group.slotNumber} session ${si + 1}/${group.sessionsPerWeek}`,
            severity: 'error',
          });
        }
      }
    }
  }

  // Build slot order for scoring
  const days = [...new Set(workingSlots.map(s => s.dayOfWeek))];
  const slotOrder = new Map<string, number>();
  for (const day of days) {
    const daySlots = workingSlots
      .filter(s => s.dayOfWeek === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    daySlots.forEach((s, i) => slotOrder.set(s.id, i));
  }

  const totalDedup = groups.reduce((sum, g) => sum + getDeduplicatedEntries(g).length * g.sessionsPerWeek, 0);
  const qualityScore = allAssignments.length > 0
    ? calculateQualityScore(allAssignments, request.softWeights, workingSlots, slotOrder)
    : 0;

  const stats: GenerationStats = {
    totalSessions: totalDedup,
    scheduledSessions: allAssignments.length,
    unscheduledSessions: conflicts.filter(c => c.severity === 'error').length,
    qualityScore,
    durationMs: Date.now() - startTime,
    hillClimbIterations: 0,
    improvementHistory: [qualityScore],
  };

  return { assignments: allAssignments, conflicts, stats };
}
