// ─── Engine Type Definitions ───────────────────────────────

/** A day-time slot reference used during scheduling. */
export interface TimeSlot {
  id: string;
  slotName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  isBreak: boolean;
}

/** A classroom option for scheduling. */
export interface RoomOption {
  id: string;
  classroomName: string;
  capacity: number;
  roomType: string; // "classroom" | "lab"
}

/** Represents one course-batch-faculty tuple that needs N sessions placed. */
export interface SessionRequirement {
  id: string; // unique key for this requirement
  courseId: string;
  courseCode: string;
  courseName: string;
  batchId: string;
  batchLabel: string; // e.g. "BTech ICT Sem-3 A"
  facultyId: string;
  facultyCode: string;
  categoryId: string | null;
  categoryName: string | null;
  sessionsNeeded: number; // lectures per week
  sessionType: 'lecture' | 'tutorial' | 'lab';
  studentsEnrolled: number;
  requiresLab: boolean; // true for lab sessions
  isFixed: boolean;
  fixedSlotId?: string;
  fixedRoomId?: string;
}

/** A successfully placed session. */
export interface ScheduleAssignment {
  courseId: string;
  courseCode: string;
  courseName: string;
  facultyId: string;
  facultyCode: string;
  classroomId: string;
  classroomName: string;
  slotId: string;
  slotName: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  batchId: string;
  batchLabel: string;
  sessionType: 'lecture' | 'tutorial' | 'lab';
  isFixed: boolean;
  categoryId: string | null;
  categoryName: string | null;
  courseSlotNumber?: number; // which Course Slot this entry belongs to (1..N)
}

/** Info about a session that could not be placed. */
export interface ConflictInfo {
  courseCode: string;
  courseName: string;
  batchLabel: string;
  facultyCode: string | null;
  reason: string;
  severity: 'error' | 'warning';
}

/** Weights for each soft constraint (SC-1 through SC-8). */
export interface SoftConstraintConfig {
  sameCategorySameSlot: number;        // SC-1
  minimizeFacultyIdleGaps: number;     // SC-2
  avoidFirstLastSlot: number;          // SC-3
  distributeSessionsAcrossDays: number; // SC-4
  preferConsistentTimeSlots: number;   // SC-5
  minimizeRoomChanges: number;         // SC-6
  avoidExcessiveConsecutive: number;   // SC-7
  balanceFacultyWorkload: number;      // SC-8
}

/** Default soft-constraint weights. */
export const DEFAULT_SOFT_WEIGHTS: SoftConstraintConfig = {
  sameCategorySameSlot: 1.0,
  minimizeFacultyIdleGaps: 1.5,
  avoidFirstLastSlot: 0.8,
  distributeSessionsAcrossDays: 2.0,
  preferConsistentTimeSlots: 0.5,
  minimizeRoomChanges: 1.0,
  avoidExcessiveConsecutive: 1.2,
  balanceFacultyWorkload: 1.5,
};

/** Mapping from DB constraintKey to SoftConstraintConfig key. */
export const CONSTRAINT_KEY_MAP: Record<string, keyof SoftConstraintConfig> = {
  'SC-1': 'sameCategorySameSlot',
  'SC-2': 'minimizeFacultyIdleGaps',
  'SC-3': 'avoidFirstLastSlot',
  'SC-4': 'distributeSessionsAcrossDays',
  'SC-5': 'preferConsistentTimeSlots',
  'SC-6': 'minimizeRoomChanges',
  'SC-7': 'avoidExcessiveConsecutive',
  'SC-8': 'balanceFacultyWorkload',
};

/** Faculty unavailability period. */
export interface FacultyUnavailabilityEntry {
  facultyId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

/** Room unavailability period. */
export interface RoomUnavailabilityEntry {
  classroomId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
}

/** All input data needed for timetable generation. */
export interface ScheduleRequest {
  slots: TimeSlot[];
  rooms: RoomOption[];
  sessionRequirements: SessionRequirement[];
  facultyUnavailability: FacultyUnavailabilityEntry[];
  roomUnavailability: RoomUnavailabilityEntry[];
  facultyMaxLoads: Map<string, number>; // facultyId → maxLoad
  softWeights: SoftConstraintConfig;
  maxHillClimbIterations: number;
  courseSlotMode: boolean;
  courseSlotGroups?: CourseSlotGroup[];
}

/** A group of courses assigned to the same Course Slot. */
export interface CourseSlotGroup {
  slotNumber: number;        // 1, 2, ..., N
  courseIds: string[];        // All course IDs in this slot
  sessionsPerWeek: number;   // How many time periods this slot needs per week
  sessions: SessionRequirement[];  // All session requirements belonging to this slot
}

/** Generation statistics. */
export interface GenerationStats {
  totalSessions: number;
  scheduledSessions: number;
  unscheduledSessions: number;
  qualityScore: number;
  durationMs: number;
  hillClimbIterations: number;
  improvementHistory: number[]; // score after each HC iteration
}

/** Final output of the scheduling engine. */
export interface ScheduleResult {
  assignments: ScheduleAssignment[];
  conflicts: ConflictInfo[];
  stats: GenerationStats;
}

/** Validation error from pre-generation check. */
export interface ValidationError {
  field: string;
  message: string;
  details?: string;
}
