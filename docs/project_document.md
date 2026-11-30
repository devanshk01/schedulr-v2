# Schedulr — University Timetable Generation Platform: Complete Project Documentation

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Background & Motivation](#2-problem-background--motivation)
3. [Technology Stack](#3-technology-stack)
4. [Application Structure & File Map](#4-application-structure--file-map)
5. [Data Model (Database Schema)](#5-data-model-database-schema)
6. [User Roles & Authentication](#6-user-roles--authentication)
7. [Application Features & UI Pages](#7-application-features--ui-pages)
8. [Input Data Pipeline](#8-input-data-pipeline)
9. [Course Slot Allocation Mechanism](#9-course-slot-allocation-mechanism)
10. [Scheduling Engine — Types & Data Structures](#10-scheduling-engine--types--data-structures)
11. [Pre-Generation Validation](#11-pre-generation-validation)
12. [Scheduling Algorithm — Individual Mode](#12-scheduling-algorithm--individual-mode)
13. [Scheduling Algorithm — Course Slot Mode](#13-scheduling-algorithm--course-slot-mode)
14. [Soft Constraint Scoring & Quality Measurement](#14-soft-constraint-scoring--quality-measurement)
15. [Timetable Output, Visualization & Export](#15-timetable-output-visualization--export)
16. [Experimental Dataset & Results](#16-experimental-dataset--results)
17. [Hard Constraints — Full Specification](#17-hard-constraints--full-specification)
18. [Soft Constraints — Full Specification](#18-soft-constraints--full-specification)
19. [API Routes Reference](#19-api-routes-reference)
20. [CSV Import System](#20-csv-import-system)
21. [Limitations & Future Work](#21-limitations--future-work)

---

## 1. Project Overview

**Project Name:** Schedulr (branded as "Schedulr" in the UI header)

**What it is:** A fully functional, web-based automated university timetable generation platform. An administrator enters all academic data (courses, faculty, batches, classrooms, time slots), configures Course Slot groupings, and the system automatically generates a valid, optimized weekly timetable.

**Core differentiator:** The system implements a **Course Slot allocation mechanism** specific to the university's scheduling practice. Courses are grouped into predefined Course Slots (typically 8), and entire slots are scheduled as atomic units into time periods. When a Course Slot is placed at a time period, ALL courses in that slot run simultaneously in separate classrooms.

**Deployment model:** Self-contained single-machine application. Uses an embedded SQLite database — no external database server needed. Runs on any system with Node.js.

**Authors:**
- Devansh Kukadia (202303030)
- Sri Sadana Dharavath (202301121)
- Mahak Khurdia (202518039)
- Faculty Mentor: Prof. Brajesh Dhiman

**Institution:** Dhirubhai Ambani Institute of Information and Communication Technology (DA-IICT), Gandhinagar, India.

---

## 2. Problem Background & Motivation

### Why University Timetabling Is Hard

University timetable scheduling is a well-known **NP-complete** combinatorial optimization problem. It requires the simultaneous assignment of:

- **Courses** to **time periods** (day + time)
- **Faculty members** to teach those courses
- **Student batches** to attend those courses
- **Classrooms** to host those sessions

...all while satisfying a large number of hard constraints (must not violate) and soft constraints (should minimize violations).

The number of possible assignments is astronomically large. For a university with 88 courses, 40 time slots, and 49 classrooms, the raw search space is in the order of billions of combinations.

### Why Manual Timetabling Fails

- Takes weeks of manual effort by experienced administrators
- Prone to human error — missed conflicts, double-bookings
- Cannot systematically optimize for quality (e.g., minimizing faculty idle gaps)
- Changes cascade unpredictably — moving one course can break many others
- No formal guarantee that all hard constraints are satisfied

### The Course Slot Requirement

The target university follows a specific scheduling practice:

1. All offered courses are partitioned into N **Course Slots** (typically N=8)
2. Each Course Slot is mapped to specific time periods in the weekly schedule
3. When a Course Slot is placed at a time period, ALL courses in that slot run simultaneously
4. This prevents student conflicts within a slot (a student can only take one course per slot)
5. The slot assignment must respect rules about core vs. elective courses

This Course Slot mechanism is NOT a standard feature of generic timetabling software. It required custom algorithm design.

---

## 3. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Frontend Framework | Next.js (App Router) | 16 | Server-side rendering, routing, API routes |
| UI Library | React | 19 | Component-based UI |
| Styling | Tailwind CSS | 4 | Utility-first responsive CSS |
| Language | TypeScript | 5.x | Type-safe development |
| ORM | Prisma | 5.22 | Type-safe database access, migrations |
| Database | SQLite | embedded | Zero-configuration relational database |
| Authentication | NextAuth.js | v5 | Credential-based auth with session management |
| Password Hashing | bcryptjs | - | Secure password storage |
| Excel Export | ExcelJS | - | XLSX file generation for timetable export |
| CSV Parsing | Built-in | - | Server-side CSV parsing for bulk import |

### Why These Choices

- **Next.js App Router**: Combines frontend and backend in one project. API routes act as the backend without needing a separate server.
- **SQLite**: Zero configuration, file-based database. The entire database is a single file (`prisma/dev.db`). No PostgreSQL/MySQL setup needed.
- **Prisma**: Generates TypeScript types from the schema, ensuring compile-time safety for all database queries.
- **Tailwind CSS**: Rapid UI development with utility classes. No custom CSS files needed.

---

## 4. Application Structure & File Map

```
time-table-generator-new/
├── prisma/
│   ├── schema.prisma          # Database schema (18 models, 287 lines)
│   ├── dev.db                 # SQLite database file
│   └── seed.js                # Database seeding script
│
├── src/
│   ├── app/
│   │   ├── layout.tsx         # Root layout
│   │   ├── page.tsx           # Landing/home page
│   │   ├── login/page.tsx     # Login page
│   │   │
│   │   ├── (dashboard)/       # Dashboard layout group
│   │   │   ├── layout.tsx     # Sidebar + header layout (82 lines)
│   │   │   │
│   │   │   ├── admin/         # Admin-only pages
│   │   │   │   ├── page.tsx           # Admin dashboard
│   │   │   │   ├── users/page.tsx     # User management
│   │   │   │   ├── departments/page.tsx
│   │   │   │   ├── categories/page.tsx
│   │   │   │   ├── batches/page.tsx
│   │   │   │   ├── courses/page.tsx
│   │   │   │   ├── faculty/page.tsx
│   │   │   │   ├── classrooms/page.tsx
│   │   │   │   ├── slots/page.tsx     # Time slot management
│   │   │   │   ├── faculty-course/page.tsx
│   │   │   │   ├── batch-course/page.tsx
│   │   │   │   ├── course-slots/page.tsx  # Course Slot config
│   │   │   │   ├── csv-import/page.tsx    # Bulk CSV import
│   │   │   │   ├── generate/page.tsx      # Timetable generation
│   │   │   │   └── timetable/page.tsx     # Timetable management
│   │   │   │
│   │   │   ├── faculty/       # Faculty-role pages
│   │   │   │   ├── page.tsx           # Faculty dashboard
│   │   │   │   └── profile/page.tsx
│   │   │   │
│   │   │   ├── student/       # Student-role pages
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   └── timetable/     # Timetable viewing (all roles)
│   │   │       └── page.tsx   # Grid view with 4 perspectives (285 lines)
│   │   │
│   │   └── api/               # API Routes (backend)
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── admin/
│   │       │   ├── courses/route.ts
│   │       │   ├── faculty/route.ts
│   │       │   ├── batches/route.ts
│   │       │   ├── classrooms/route.ts
│   │       │   ├── slots/route.ts
│   │       │   ├── departments/route.ts
│   │       │   ├── categories/route.ts
│   │       │   ├── faculty-course/route.ts
│   │       │   ├── batch-course/route.ts
│   │       │   ├── course-slots/route.ts    # Course Slot CRUD
│   │       │   ├── course-slots/config/route.ts
│   │       │   ├── course-slots/validate/route.ts
│   │       │   ├── csv-import/route.ts      # Bulk CSV import
│   │       │   ├── generate/route.ts        # Timetable generation (284 lines)
│   │       │   ├── timetables/route.ts
│   │       │   ├── timetables/[id]/route.ts
│   │       │   ├── timetables/[id]/publish/route.ts
│   │       │   ├── users/route.ts
│   │       │   └── soft-weights/route.ts
│   │       └── timetable/
│   │           ├── views/route.ts   # Timetable viewing API
│   │           └── export/route.ts  # Excel export
│   │
│   └── lib/
│       ├── auth.ts            # NextAuth configuration
│       ├── prisma.ts          # Prisma client singleton
│       ├── api-response.ts    # Standardized API response helpers
│       └── engine/            # THE SCHEDULING ENGINE
│           ├── types.ts       # All type definitions (172 lines)
│           ├── scheduler.ts   # Main scheduling algorithms (751 lines)
│           ├── validator.ts   # Pre-generation validation (177 lines)
│           └── scoring.ts     # Soft constraint penalties (205 lines)
│
├── Report/                    # LaTeX report (do not modify)
│   ├── main.tex
│   └── main.pdf
│
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.ts
└── .env
```

### Key Engine Files (Most Important for Understanding the Algorithms)

1. **`src/lib/engine/types.ts`** (172 lines) — All TypeScript interfaces: `TimeSlot`, `RoomOption`, `SessionRequirement`, `ScheduleAssignment`, `ConflictInfo`, `SoftConstraintConfig`, `CourseSlotGroup`, `ScheduleRequest`, `ScheduleResult`, `GenerationStats`
2. **`src/lib/engine/scheduler.ts`** (751 lines) — The complete scheduling engine with two algorithms
3. **`src/lib/engine/scoring.ts`** (205 lines) — All 8 soft constraint penalty functions and quality score calculation
4. **`src/lib/engine/validator.ts`** (177 lines) — Pre-generation validation checks

---

## 5. Data Model (Database Schema)

The database has **18 models** organized into 5 logical groups. The schema is defined in `prisma/schema.prisma` (287 lines). Here is every model with every field:

### Group 1: Authentication

**User**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| email | String (unique) | Login email |
| username | String (unique) | Login username |
| passwordHash | String | bcrypt-hashed password |
| name | String? | Display name |
| role | String | "admin", "faculty", or "student" (default: "student") |
| isActive | Boolean | Whether account is active (default: true) |
| facultyCode | String? (unique) | Links to Faculty record if role is "faculty" |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-updated |

### Group 2: Academic Master Data

**Department**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| departmentName | String (unique) | e.g., "Information and Communication Technology" |
| createdAt | DateTime | Auto-set |

**Category**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| categoryName | String (unique) | e.g., "Core", "Elective", "Open Elective" |
| createdAt | DateTime | Auto-set |

**Batch**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| program | String | e.g., "BTech", "MTech", "MSc", "PhD" |
| branch | String | e.g., "ICT", "CS", "MnC", "EVD" |
| semester | Int | e.g., 1, 2, 3, 4, 5, 6, 7, 8 |
| section | String? | e.g., "A", "B", null for no sections |
| strength | Int | Number of students in this batch (default: 0) |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (program, branch, semester, section) |

**Course**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| courseCode | String (unique) | e.g., "IT201", "MA203", "CS301" |
| courseName | String | e.g., "Data Structures", "Linear Algebra" |
| lectures | Int | L in L-T-P-C (lectures per week, default: 0) |
| tutorials | Int | T in L-T-P-C (tutorials per week, default: 0) |
| labs | Int | P in L-T-P-C (lab sessions per week, default: 0) |
| credits | Int | C in L-T-P-C (credit hours, default: 0) |
| createdAt | DateTime | Auto-set |

**Faculty**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| facultyCode | String (unique) | e.g., "SM1", "AR2", "TB", "PA" |
| facultyName | String | Full name |
| facultyEmail | String? | Email address |
| maxLoad | Int | Maximum weekly teaching periods (default: 20) |
| createdAt | DateTime | Auto-set |

**Classroom**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| classroomName | String (unique) | e.g., "LT-1", "CEP202", "LAB-A" |
| capacity | Int | Seating capacity |
| roomType | String | "classroom" or "lab" (default: "classroom") |
| createdAt | DateTime | Auto-set |

**Slot** (Time Slot / Time Period)
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| slotName | String | e.g., "Slot-1", "Slot-2", "Break" |
| dayOfWeek | String | "Monday", "Tuesday", ..., "Saturday" |
| startTime | String | "08:30", "09:30", etc. (HH:MM format) |
| endTime | String | "09:25", "10:25", etc. (HH:MM format) |
| isBreak | Boolean | Whether this is a break period (default: false) |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (dayOfWeek, startTime, endTime) |

### Group 3: Course Slot System

**CourseSlotConfig**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| totalSlots | Int | Number of Course Slots (default: 8) |
| name | String | Config name (default: "Default Config") |
| isActive | Boolean | Whether this config is the active one (default: true) |
| createdAt | DateTime | Auto-set |

**CourseSlotAssignment**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| configId | String (FK) | References CourseSlotConfig |
| courseId | String (FK) | References Course |
| slotNumber | Int | 1, 2, 3, ..., N (which Course Slot this course belongs to) |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (configId, courseId) — a course belongs to exactly one slot per config |

### Group 4: Junction / Assignment Tables

**BatchCourse** (which batches take which courses)
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| courseId | String (FK) | References Course |
| batchId | String (FK) | References Batch |
| categoryId | String? (FK) | References Category (optional — "Core", "Elective", etc.) |
| studentsEnrolled | Int | Number of students enrolled from this batch (default: 0) |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (courseId, batchId) |

**FacultyCourse** (which faculty can teach which courses)
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| courseId | String (FK) | References Course |
| facultyId | String (FK) | References Faculty |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (courseId, facultyId) |

### Group 5: Availability

**FacultyUnavailability**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| facultyId | String (FK) | References Faculty |
| dayOfWeek | String | "Monday", etc. |
| startTime | String | "08:30", etc. |
| endTime | String | "09:25", etc. |

**RoomUnavailability**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| classroomId | String (FK) | References Classroom |
| dayOfWeek | String | "Monday", etc. |
| startTime | String | "08:30", etc. |
| endTime | String | "09:25", etc. |

### Group 6: Timetable Output

**Timetable**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| name | String | e.g., "Winter '26 Timetable" |
| academicTerm | String | e.g., "Winter '26" |
| status | String | "draft", "published", or "archived" |
| qualityScore | Float? | 0–100 score from scoring engine |
| totalSessions | Int | Total session demand |
| scheduledSessions | Int | Successfully placed sessions |
| unscheduledSessions | Int | Failed/conflicted sessions |
| generatedAt | DateTime? | When generation ran |
| publishedAt | DateTime? | When published |
| createdAt | DateTime | Auto-set |
| updatedAt | DateTime | Auto-updated |

**TimetableEntry** (one row per placed session)
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| timetableId | String (FK) | References Timetable |
| courseId | String (FK) | References Course |
| facultyId | String (FK) | References Faculty |
| classroomId | String (FK) | References Classroom |
| slotId | String (FK) | References Slot (time period) |
| batchId | String (FK) | References Batch |
| isFixed | Boolean | Whether this was a pre-assigned/fixed session |
| sessionType | String | "lecture", "tutorial", or "lab" |
| createdAt | DateTime | Auto-set |
| **Unique constraint**: (timetableId, slotId, classroomId) — no two entries in same room at same time |

**ConflictReport** (sessions that could NOT be placed)
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| timetableId | String (FK) | References Timetable |
| courseCode | String | Course code of conflicted session |
| courseName | String | Course name |
| batchInfo | String | Batch label |
| facultyCode | String? | Faculty code |
| reason | String | Human-readable reason for failure |
| severity | String | "error" or "warning" |
| createdAt | DateTime | Auto-set |

### Group 7: Soft Constraint Configuration

**SoftConstraintWeight**
| Field | Type | Description |
|-------|------|-------------|
| id | String (UUID) | Primary key |
| constraintKey | String (unique) | "SC-1", "SC-2", ..., "SC-8" |
| constraintName | String | Human-readable name |
| weight | Float | Weight multiplier (default: 1.0) |
| isEnabled | Boolean | Whether this constraint is active (default: true) |

---

## 6. User Roles & Authentication

The system uses **NextAuth v5** with credential-based authentication (email + password). Passwords are hashed with bcrypt.

### Three Roles

| Role | Access |
|------|--------|
| **admin** | Full access: all CRUD pages, CSV import, Course Slot configuration, timetable generation, publish/archive, view timetable, user management |
| **faculty** | Dashboard, profile page, view published timetable |
| **student** | Dashboard, view published timetable |

### Navigation Sidebar Links

**Admin sees:**
Dashboard, Users, Departments, Categories, Batches, Slots, Faculty, Courses, Classrooms, Faculty-Course, Batch-Course, Course Slots, CSV Import, Generate, Timetable Mgmt, View Timetable

**Faculty sees:** Dashboard, Profile, View Timetable

**Student sees:** Dashboard, View Timetable

---

## 7. Application Features & UI Pages

### Admin Dashboard
- Overview statistics (total courses, faculty, batches, classrooms, etc.)
- Quick navigation to key sections

### Data Management Pages (Courses, Faculty, Batches, Classrooms, Slots, Departments, Categories)
- Each page has a list/table view of existing records
- Add new records via forms
- Edit existing records inline or via modal
- Delete records (with cascade behavior where appropriate)
- Search/filter capabilities

### Faculty-Course Mapping Page
- View existing mappings (which faculty teaches which course)
- Add new mappings by selecting a course and a faculty member
- Delete mappings
- Shows course code, course name, faculty code, faculty name

### Batch-Course Mapping Page
- View existing assignments (which batches take which courses)
- Add new assignments with enrollment count and optional category
- Delete assignments
- Shows batch label, course code, course name, category, enrollment

### Course Slot Configuration Page
- **Configure number of slots**: Admin sets total slots (e.g., 8)
- **Dynamic slot display**: Shows Slot-1 through Slot-N
- **Assign courses to slots**: Drag/select courses into slots
- **Unassigned courses panel**: Shows courses not yet assigned to any slot
- **Validation**: Every course must belong to exactly one slot
- **Slot assignment count display**: Shows how many courses are in each slot

### CSV Import Page
- Supports bulk import of **10 entity types**:
  1. Departments
  2. Categories
  3. Courses
  4. Faculty
  5. Batches
  6. Classrooms
  7. Time Slots
  8. Faculty-Course mappings
  9. Batch-Course assignments
  10. Course Slot assignments
- File upload with validation
- Error reporting for invalid rows
- Success/failure counts

### Timetable Generation Page
- Input fields: Timetable Name, Academic Term
- Optional: Custom soft constraint weights
- "Generate" button triggers the engine
- Real-time display of results:
  - Quality score (0–100)
  - Total sessions, scheduled sessions, unscheduled sessions
  - Generation time in milliseconds
  - List of conflicts with reasons and severity

### Timetable Management Page
- List of all generated timetables (draft, published, archived)
- Actions: Publish, Archive, Delete
- Only one timetable can be published at a time
- Shows quality score, session counts, generation date

### Timetable View Page (accessible to all roles)
- **4 view modes:**
  1. **Complete**: All entries in a grid (days × time periods)
  2. **Batch-wise**: Filter by specific batch
  3. **Faculty-wise**: Filter by specific faculty member
  4. **Room-wise**: Filter by specific classroom
- **Color-coded entries**: 8-color palette based on Course Slot number
  - Slot-1: Blue, Slot-2: Emerald, Slot-3: Amber, Slot-4: Rose
  - Slot-5: Violet, Slot-6: Cyan, Slot-7: Orange, Slot-8: Pink
- **Entry merging**: When the same course runs for multiple batches in the same time period, entries are merged into one card showing all batch labels
- **Room sharing display**: Merged entries show the shared classroom
- **Excel export**: Download button generates an XLSX file
- **Legend**: Shows Course Slot color mapping

---

## 8. Input Data Pipeline

The data flows through the system as follows:

```
1. Admin enters master data:
   Departments → Categories → Courses (with L-T-P-C) → Faculty (with maxLoad)
   → Batches (with program/branch/semester/section/strength)
   → Classrooms (with capacity and type) → Time Slots (with day/time/break)

2. Admin creates mappings:
   Faculty-Course: Which faculty teaches which course
   Batch-Course: Which batches take which courses (with enrollment count + category)

3. Admin configures Course Slots:
   Set total slots (e.g., 8)
   Assign each course to exactly one slot

4. Admin triggers generation:
   System loads all data from database
   Builds SessionRequirements from Batch-Course mappings
   Detects Course Slot mode (if active config exists)
   Runs pre-generation validation
   Runs scheduling algorithm
   Saves results (TimetableEntry + ConflictReport)

5. Admin publishes timetable:
   Changes status from "draft" to "published"
   Published timetable becomes visible to all users
```

### How SessionRequirements Are Built (from `generate/route.ts`)

For each BatchCourse assignment in the database, the system creates up to 3 SessionRequirements:

1. **If course.lectures > 0**: Creates a LECTURE session requirement
   - sessionsNeeded = course.lectures (e.g., 3 lectures per week)
   - requiresLab = false
   - facultyId = first eligible faculty from FacultyCourse mapping

2. **If course.tutorials > 0**: Creates a TUTORIAL session requirement
   - sessionsNeeded = course.tutorials
   - requiresLab = false
   - facultyId = first eligible faculty

3. **If course.labs > 0**: Creates a LAB session requirement
   - sessionsNeeded = course.labs
   - requiresLab = true (must be assigned to a lab-type room)
   - facultyId = second eligible faculty if available, otherwise first

Each SessionRequirement contains: courseId, courseCode, courseName, batchId, batchLabel, facultyId, facultyCode, categoryId, categoryName, sessionsNeeded, sessionType, studentsEnrolled, requiresLab, isFixed.

---

## 9. Course Slot Allocation Mechanism

### What Are Course Slots?

Course Slots are a grouping mechanism. All offered courses are partitioned into N groups (typically N=8). Each group is called a "Course Slot."

**Purpose:** When Course Slot K is placed at a time period (e.g., Monday 9:00 AM), ALL courses in Slot K happen simultaneously, each in its own classroom. This means:
- Students can only take ONE course from each Course Slot
- No scheduling conflict is possible between courses in the same slot (by design)
- Conflicts only need to be checked BETWEEN different slots

### Allocation Rules

**Rule 1 — Core Course Separation:**
If two courses are both CORE (mandatory) for the same batch, they MUST be in different slots.
Example: For BTech Sem-III MnC, Linear Algebra, Probability, and Data Structures must all be in different slots because students must attend all three.

**Rule 2 — Elective Co-location (Allowed):**
Multiple ELECTIVE courses for the same batch CAN share a slot, because students only pick one.
Example: BTech Sem-V ICT offers Machine Learning, Cloud Computing, and Computer Vision — all can be in Slot-4 because a student picks only one.

**Rule 3 — Core + Elective Separation:**
A core course and an elective for the same batch CANNOT share a slot. The student must attend the core course AND might choose the elective — they'd conflict.

**Rule 4 — Cross-Batch Compatibility:**
Courses from different batches can share a slot ONLY if their student populations don't overlap. The fundamental condition is:

```
S(Ci) ∩ S(Cj) = ∅
```

Where S(C) is the set of students eligible for course C.

### How Course Slots Become CourseSlotGroups

When generation is triggered (`generate/route.ts` lines 153-205):

1. Load the active CourseSlotConfig and its assignments
2. Build a map: courseId → slotNumber
3. Group all SessionRequirements by their course's slot number
4. For each slot number, create a `CourseSlotGroup`:
   - `slotNumber`: 1, 2, ..., N
   - `courseIds`: All course IDs in this slot
   - `sessionsPerWeek`: Maximum of all sessionsNeeded values across courses in the slot
   - `sessions`: All SessionRequirement objects belonging to this slot

---

## 10. Scheduling Engine — Types & Data Structures

All types are defined in `src/lib/engine/types.ts` (172 lines).

### TimeSlot
Represents one time period in the week:
```typescript
{
  id: string;        // UUID
  slotName: string;  // e.g., "Slot-1", "Slot-2"
  dayOfWeek: string; // "Monday", "Tuesday", ..., "Saturday"
  startTime: string; // "08:30" (HH:MM)
  endTime: string;   // "09:25" (HH:MM)
  isBreak: boolean;  // true for break periods (excluded from scheduling)
}
```

### RoomOption
```typescript
{
  id: string;
  classroomName: string; // e.g., "LT-1", "CEP202"
  capacity: number;
  roomType: string;      // "classroom" or "lab"
}
```

### SessionRequirement
One course-batch-faculty tuple that needs N sessions placed:
```typescript
{
  id: string;
  courseId: string;
  courseCode: string;     // e.g., "IT201"
  courseName: string;    // e.g., "Data Structures"
  batchId: string;
  batchLabel: string;    // e.g., "BTech ICT Sem-3 A"
  facultyId: string;
  facultyCode: string;   // e.g., "SM1"
  categoryId: string | null;
  categoryName: string | null;
  sessionsNeeded: number;     // How many times per week (e.g., 3 lectures)
  sessionType: 'lecture' | 'tutorial' | 'lab';
  studentsEnrolled: number;
  requiresLab: boolean;
  isFixed: boolean;
  fixedSlotId?: string;
  fixedRoomId?: string;
}
```

### ScheduleAssignment
A successfully placed session:
```typescript
{
  courseId, courseCode, courseName: string;
  facultyId, facultyCode: string;
  classroomId, classroomName: string;
  slotId, slotName: string;
  dayOfWeek: string;
  startTime, endTime: string;
  batchId, batchLabel: string;
  sessionType: 'lecture' | 'tutorial' | 'lab';
  isFixed: boolean;
  categoryId, categoryName: string | null;
  courseSlotNumber?: number;  // Which Course Slot (1-8), only in slot mode
}
```

### CourseSlotGroup
```typescript
{
  slotNumber: number;             // 1, 2, ..., N
  courseIds: string[];             // All course IDs in this slot
  sessionsPerWeek: number;        // How many time periods per week
  sessions: SessionRequirement[]; // All session requirements in this slot
}
```

### ScheduleRequest (all inputs to the engine)
```typescript
{
  slots: TimeSlot[];
  rooms: RoomOption[];
  sessionRequirements: SessionRequirement[];
  facultyUnavailability: FacultyUnavailabilityEntry[];
  roomUnavailability: RoomUnavailabilityEntry[];
  facultyMaxLoads: Map<string, number>;
  softWeights: SoftConstraintConfig;
  maxHillClimbIterations: number;  // default 500
  courseSlotMode: boolean;
  courseSlotGroups?: CourseSlotGroup[];
}
```

### SoftConstraintConfig (weights for each of the 8 soft constraints)
```typescript
{
  sameCategorySameSlot: 1.0,           // SC-1
  minimizeFacultyIdleGaps: 1.5,        // SC-2
  avoidFirstLastSlot: 0.8,             // SC-3
  distributeSessionsAcrossDays: 2.0,   // SC-4
  preferConsistentTimeSlots: 0.5,      // SC-5
  minimizeRoomChanges: 1.0,            // SC-6
  avoidExcessiveConsecutive: 1.2,      // SC-7
  balanceFacultyWorkload: 1.5,         // SC-8
}
```

### ScheduleResult (output of the engine)
```typescript
{
  assignments: ScheduleAssignment[];  // Successfully placed sessions
  conflicts: ConflictInfo[];          // Sessions that could not be placed
  stats: GenerationStats;             // Quality score, timing, counts
}
```

### GenerationStats
```typescript
{
  totalSessions: number;
  scheduledSessions: number;
  unscheduledSessions: number;
  qualityScore: number;        // 0–100
  durationMs: number;          // Generation time in milliseconds
  hillClimbIterations: number;
  improvementHistory: number[]; // Score after each hill-climbing iteration
}
```

---

## 11. Pre-Generation Validation

Before the scheduling engine runs, the validator (`src/lib/engine/validator.ts`, 177 lines) performs these checks:

### Common Validations (Both Modes)

1. **Faculty Assignment Check**: Every session requirement must have a non-null facultyId
2. **Faculty-Course Mapping Consistency**: The faculty-course key must exist in the mappings
3. **Room Capacity Check**: For each session, at least one room must exist with sufficient capacity and correct type (lab vs. classroom)
4. **Slot-Room Capacity Check**: Total session demand must not exceed (working slots × rooms)
5. **Faculty Max Load Check**: Each faculty's total assigned sessions must not exceed their maxLoad
6. **Slots Exist**: At least one non-break time slot must exist
7. **Rooms Exist**: At least one classroom must exist
8. **Sessions Exist**: At least one session requirement must exist

### Course Slot Mode Validations (Additional)

9. **Faculty Slot Conflict**: No faculty member may teach TWO different courses within the same Course Slot. Since all courses in a slot run simultaneously, one faculty member can only teach one of them.
10. **Room Demand Warning**: If a Course Slot has more unique (courseId, batchId) pairs than available rooms, a warning is logged (but generation is not blocked — the scheduler handles overflow gracefully with best-effort placement).
11. **Time Period Demand**: The sum of sessionsPerWeek across all Course Slot groups must not exceed available time periods.

---

## 12. Scheduling Algorithm — Individual Mode

**File:** `src/lib/engine/scheduler.ts`, function `generateSchedule()` (lines 120-346)

This mode is used when Course Slot configuration is NOT active. It schedules individual course sessions independently.

### Internal State (SchedulerState)

The scheduler maintains occupancy maps for fast constraint checking:
```
assignments: ScheduleAssignment[]
facultySlot: Map<slotId, Set<facultyId>>     // Which faculty are busy at each time
batchSlot: Map<slotId, Set<batchId>>         // Which batches are busy at each time
roomSlot: Map<slotId, Set<classroomId>>      // Which rooms are occupied at each time
facultyDaySlots: Map<facultyId, Map<day, slotId[]>>  // Faculty's slots per day (for consecutive check)
facultyLoad: Map<facultyId, number>          // Current assignment count per faculty
```

### Phase 1: Greedy CSP Placement

**Step 1 — Expand sessions:**
Each SessionRequirement with `sessionsNeeded = N` is expanded into N individual sessions.

**Step 2 — Sort by most-constrained-first:**
Sessions are sorted by:
1. Fixed sessions first (pre-assigned to specific slot+room)
2. Lab sessions before lectures (more constrained — need lab-type rooms)
3. Higher enrollment first (fewer suitable rooms by capacity)

**Step 3 — For each session, try to place it:**
```
For each session s:
  Order time periods by distribution preference:
    - Prefer days where this course does NOT already have sessions (SC-4)
    - Within each day group, prefer middle time slots (SC-3)
  
  For each candidate time period t:
    Check HC-2: Faculty not unavailable at this time? → skip if unavailable
    Check HC-1: Faculty not already assigned at this time? → skip if busy
    Check HC-4: Batch not already assigned at this time? → skip if busy  
    Check HC-3: Faculty not over max load? → break (won't improve)
    Check HC-12: Would NOT create consecutive lectures for faculty? → skip if would
    
    Find suitable rooms (sorted by capacity ascending = smallest-sufficient-first):
      Filter: correct room type (lab if needed), capacity >= enrolled students
      For each room r:
        Check HC-5: Room not occupied at this time? → skip if occupied
        Check room not unavailable? → skip if unavailable
        
        ALL CHECKS PASS → Place session at (t, r)!
        Update all occupancy maps.
        Break out of both loops.
    
  If not placed → Record as conflict with reason
```

### Phase 2: Hill-Climbing Optimization

After greedy placement, the algorithm tries to improve soft constraint satisfaction:

```
currentScore = ComputePenalty(assignments)
For iter = 1 to 500:
  bestSwapScore = currentScore
  pairsToTry = min(2 * |assignments|, 200)
  
  For p = 1 to pairsToTry:
    Pick random pair (i, j) from assignments
    Skip if either is fixed
    
    Check if swap is valid:
      - Faculty not unavailable at new time
      - Room not unavailable at new time  
      - Room capacity sufficient for swapped session
      - Room type compatible
    
    Compute penalty with swap applied
    If better than bestSwapScore → remember this swap
  
  If bestSwapScore < currentScore:
    Apply the best swap
    Rebuild occupancy maps
    currentScore = bestSwapScore
  Else:
    Break (local optimum reached)
```

**What a "swap" means:** Two assignments exchange their (slotId, slotName, dayOfWeek, startTime, endTime, classroomId, classroomName). Assignment A gets B's time+room, B gets A's time+room.

### Hard Constraint Check Functions (from code)

```typescript
isFacultyAvailableInSlot(state, facultyId, slotId)
  → returns true if faculty NOT in state.facultySlot[slotId]

isBatchFreeInSlot(state, batchId, slotId)
  → returns true if batch NOT in state.batchSlot[slotId]

isRoomFreeInSlot(state, classroomId, slotId)
  → returns true if room NOT in state.roomSlot[slotId]

isFacultyUnderMaxLoad(state, facultyId, maxLoads)
  → returns true if current load < maxLoad

isFacultyUnavailable(facultyId, slot, unavailMap)
  → returns true if facultyId::dayOfWeek::startTime exists in unavailMap

wouldCreateConsecutiveFaculty(state, facultyId, slot, slotOrder)
  → returns true if any existing slot on the same day has |order difference| = 1
```

---

## 13. Scheduling Algorithm — Course Slot Mode

**File:** `src/lib/engine/scheduler.ts`, function `generateSlotBasedSchedule()` (lines 478-751)

This mode is used when an active CourseSlotConfig exists with assignments.

### Key Differences from Individual Mode

1. **Atomic placement**: All courses in a Course Slot are placed at the same time period simultaneously
2. **Deduplication**: Sessions are deduplicated by (courseId, batchId) — each unique pair gets one room per time period
3. **Room sharing**: When the same course is offered to multiple batches, all batches share one classroom (the faculty teaches all batches together)
4. **Best-effort**: Does NOT require all courses in a slot to be placeable — accepts if ≥30% of entries fit
5. **No hill-climbing**: The slot-based mode does not perform post-placement optimization (hill-climbing iterations = 0)

### Global Occupancy Tracking

```
facultyOccupied: Map<timePeriodId, Set<facultyId>>
roomOccupied: Map<timePeriodId, Set<classroomId>>
batchOccupied: Map<timePeriodId, Set<batchId>>
courseSlotDayUsage: Map<slotNumber, Set<dayOfWeek>>
```

### Algorithm Steps

```
1. Sort Course Slot groups by most constrained first:
   - Higher sessionsPerWeek first
   - Then by more entries (deduplicated count) first

2. For each group g (Course Slot):
   Initialize day usage tracking for this slot
   Deduplicate sessions by (courseId, batchId) → "entries"
   
   For each session occurrence i = 1 to g.sessionsPerWeek:
     
     PRIMARY PASS (prefer unused days):
       Sort time periods: unused days first, then by startTime
       For each time period t (SKIP if day already used by this slot):
         tentative = []
         courseRoomMap = {}  // Track room per courseId for sharing
         
         For each entry e in entries:
           Check faculty free at t → skip if busy
           Check batch free at t → skip if busy
           
           If e.courseId already in courseRoomMap:
             REUSE the same room (room sharing for multi-batch courses)
             Add to tentative
           Else:
             Find smallest sufficient free room
             If found:
               courseRoomMap[e.courseId] = room
               Add to tentative
             Else:
               Record as failed entry
         
         If |tentative| >= max(1, floor(0.3 × |entries|)):
           COMMIT all tentative assignments
           Mark this day as used for this slot
           Record failed entries as warning conflicts
           BREAK to next session occurrence
     
     RELAXED PASS (if primary pass failed — allow same day):
       Try ALL time periods (including already-used days)
       Same logic as above but without day restriction
       Accept if ≥30% of entries fit
     
     If still not placed:
       Record error conflict: "No time period found for Slot-X session Y/Z"

3. Compute quality score on all placed assignments
4. Return assignments + conflicts + stats
```

### Room Sharing Detail

When Course IT414 is offered to 3 batches (BTech ICT, BTech MnC S6, BTech CS), the scheduler:
1. First batch for IT414 → finds a room, stores in `courseRoomMap["IT414_id"]`
2. Second batch for IT414 → sees `courseRoomMap` already has this courseId → reuses same room
3. Third batch for IT414 → same, reuses same room

Result: All 3 batches attend IT414 in the SAME classroom at the SAME time. The timetable view then merges these into one card showing "BTech ICT + BTech MnC S6 + BTech CS".

---

## 14. Soft Constraint Scoring & Quality Measurement

**File:** `src/lib/engine/scoring.ts` (205 lines)

### How Quality Score Is Computed

```typescript
qualityScore = max(0, 100 - (totalPenalty / maxExpectedPenalty) * 100)
```

Where:
- `totalPenalty` = weighted sum of all 8 soft constraint penalties
- `maxExpectedPenalty` = |assignments| × 5 (empirical upper bound)
- Result is rounded to 1 decimal place

### Total Penalty Computation

```
totalPenalty = w1 × P_categorySameSlot
            + w2 × P_facultyIdleGaps
            + w3 × P_firstLastSlot
            + w4 × P_distribution
            + w5 × (not computed — preferConsistentTimeSlots is defined but penalty not implemented)
            + w6 × P_roomChanges
            + w7 × P_consecutiveBatch
            + w8 × P_workloadBalance
```

Note: SC-5 (preferConsistentTimeSlots) has a weight (0.5) but is not included in the `computePenalty` function. Only 7 of the 8 soft constraints contribute to the actual penalty calculation.

### Individual Penalty Functions (Exact Implementation)

**SC-1: Category Same Slot** (`penaltyCategorySlot`)
- Groups assignments by categoryName
- For each category, counts unique slot names used
- Penalty = (uniqueSlots - 1) × 0.5 per category
- Goal: Same-category courses should share time slots

**SC-2: Faculty Idle Gaps** (`penaltyFacultyIdleGaps`)
- For each faculty member, for each day, collects the slot order indices
- Sorts them and counts gaps: gap = order[i+1] - order[i] - 1
- Each gap unit adds 1 to penalty
- Goal: Faculty sessions should be contiguous (no idle periods between classes)

**SC-3: First/Last Slot Avoidance** (`penaltyFirstLastSlot`)
- Finds the minimum and maximum slot order per day
- Each assignment at the first or last slot adds 1 to penalty
- Goal: Avoid early morning and late afternoon sessions

**SC-4: Session Distribution** (`penaltyDistribution`)
- For each (courseId, batchId), counts sessions per day
- If a day has count > 1: penalty += (count - 1) × 2
- Goal: Spread sessions of the same course across different days

**SC-6: Room Changes** (`penaltyRoomChanges`)
- For each (batchId, dayOfWeek), counts distinct classroomIds
- If > 1 room: penalty += (roomCount - 1)
- Goal: A batch should stay in the same room throughout a day

**SC-7: Consecutive Batch Periods** (`penaltyConsecutiveBatch`)
- For each (batchId, dayOfWeek), collects slot orders and sorts
- Counts consecutive runs (order difference = 1)
- If run length > 3: penalty += 2 for each additional consecutive period
- Goal: Batches shouldn't have more than 3 classes in a row

**SC-8: Faculty Workload Balance** (`penaltyWorkloadBalance`)
- For each faculty, counts sessions per day
- Computes the average across days
- penalty += |count - average| × 0.5 for each day
- Goal: Faculty should have roughly equal teaching load each day

---

## 15. Timetable Output, Visualization & Export

### Timetable View (`src/app/(dashboard)/timetable/page.tsx`, 285 lines)

**Grid Structure:**
- Columns: Active days (Monday through Saturday, only days with entries)
- Rows: Time periods sorted by start time
- Each cell: Shows all sessions at that (day, time) intersection

**Entry Merging (MergedEntry):**
When the same course (same courseCode + same facultyCode) appears multiple times in the same cell (because offered to multiple batches), entries are merged:
- Key: `${courseCode}::${facultyCode}`
- Merged entry shows: courseCode, courseName, facultyCode, classroomName, all batch labels combined

**Color Coding:**
Each course is colored based on its Course Slot number:
```
Slot-1: blue-50 bg, blue-200 border, blue-800 text
Slot-2: emerald-50, emerald-200, emerald-800
Slot-3: amber-50, amber-200, amber-800
Slot-4: rose-50, rose-200, rose-800
Slot-5: violet-50, violet-200, violet-800
Slot-6: cyan-50, cyan-200, cyan-800
Slot-7: orange-50, orange-200, orange-800
Slot-8: pink-50, pink-200, pink-800
```

Courses not assigned to any slot get a fallback color based on a hash of the courseCode.

**Entry Card Display:**
```
┌──────────────────────────┐
│ IT414                    │  ← courseCode (bold)
│ Software Project Mgmt    │  ← courseName (truncated)
│ AM1 • CEP306 • BTech ICT │  ← faculty • room • batches
│ + BTech MnC S6 + BTech CS│
└──────────────────────────┘
```

### Excel Export (`src/app/api/timetable/export/route.ts`)
- Generates an XLSX file using ExcelJS
- One sheet per view type
- Headers with day columns and time period rows
- Downloadable via the "Export Excel" button

---

## 16. Experimental Dataset & Results

### Dataset Size (Seeded Data)

| Entity | Count |
|--------|-------|
| Courses | 88 |
| Faculty Members | 76 |
| Student Batches | 22 |
| Classrooms | 34 (original) + 15 (added) = 49 |
| Time Slots (total) | 48 (40 non-break + 8 break) |
| Non-break Time Slots | 40 |
| Faculty-Course Mappings | 98 |
| Batch-Course Assignments | 245 |
| Course Slot Groups | 8 |
| Days per week | 6 (Monday–Saturday) |
| Time periods per day | ~8 (including 1–2 breaks) |
| Faculty max load | 40 (uniform) |

### Generation Performance

- **Mode:** Course Slot-based scheduling
- **Total session demand:** ~200+ (after expanding L-T-P components)
- **Successfully scheduled:** ~190+ sessions
- **Conflicts:** <10 (warnings for room/faculty overflow in certain slots)
- **Quality score:** >70 / 100
- **Generation time:** <1 second
- **Hard constraint violations:** 0 (verified)
- **Hill-climbing iterations:** N/A (slot mode doesn't use hill-climbing)

### How Courses Are Distributed Across Slots

All 88 courses are assigned to 8 Course Slots. The number of courses per slot varies. Each slot's sessionsPerWeek is determined by the maximum L-T-P value among its courses.

---

## 17. Hard Constraints — Full Specification

| ID | Constraint | Description | Enforcement |
|----|-----------|-------------|-------------|
| HC-1 | Faculty Non-Overlap | A faculty member cannot teach two classes at the same time | `isFacultyAvailableInSlot()` checks `facultySlot` map |
| HC-2 | Faculty Availability | Faculty cannot be scheduled during their unavailable periods | `isFacultyUnavailable()` checks against unavailability map |
| HC-3 | Faculty Max Load | Total weekly assignments ≤ faculty's maxLoad | `isFacultyUnderMaxLoad()` checks `facultyLoad` counter |
| HC-4 | Batch Non-Overlap | A batch cannot attend two classes at the same time | `isBatchFreeInSlot()` checks `batchSlot` map |
| HC-5 | Room Non-Overlap | A room cannot host two sessions simultaneously | `isRoomFreeInSlot()` checks `roomSlot` map |
| HC-6 | Room Type | Lab sessions must go to lab-type rooms | Filtered in room selection loop |
| HC-7 | Room Capacity | Room capacity must accommodate enrolled students | Filtered in room selection: `r.capacity >= s.studentsEnrolled` |
| HC-12 | No Consecutive Faculty (individual mode only) | Faculty shouldn't have back-to-back sessions | `wouldCreateConsecutiveFaculty()` checks slot order difference |

### Course Slot Mode Additional Constraints
| ID | Constraint | Description |
|----|-----------|-------------|
| CS-1 | No Day Reuse | Same Course Slot should not appear twice on the same day (primary pass) |
| CS-2 | Faculty Slot Conflict | A faculty member cannot teach two courses in the same Course Slot (validated before generation) |

---

## 18. Soft Constraints — Full Specification

| ID | Name | Weight | Description | Penalty Formula |
|----|------|--------|-------------|----------------|
| SC-1 | Category Grouping | 1.0 | Same-category courses should share time slots | (uniqueSlots - 1) × 0.5 per category |
| SC-2 | Faculty Idle Gaps | 1.5 | Minimize gaps between faculty sessions each day | Sum of gaps (slot order differences - 1) |
| SC-3 | First/Last Slot Avoidance | 0.8 | Avoid scheduling in first or last period of day | +1 per assignment at first/last slot |
| SC-4 | Session Distribution | 2.0 | Spread course sessions across different days | (count - 1) × 2 for days with multiple sessions |
| SC-5 | Consistent Time Slots | 0.5 | Same course at same time on different days | Defined but not computed in penalty |
| SC-6 | Room Changes | 1.0 | Minimize room changes for a batch within a day | (rooms - 1) per batch per day |
| SC-7 | Consecutive Periods | 1.2 | Avoid >3 consecutive classes for batches | +2 for each period beyond 3 consecutive |
| SC-8 | Workload Balance | 1.5 | Balance faculty's daily session counts | |count - average| × 0.5 per faculty per day |

**Quality Score Formula:**
```
score = max(0, 100 - (totalWeightedPenalty / (numAssignments × 5)) × 100)
```
Rounded to 1 decimal place.

---

## 19. API Routes Reference

All API routes are under `src/app/api/`.

### Authentication
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/[...nextauth]` | NextAuth.js credential login/logout |

### Admin CRUD APIs (all require admin role)
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST | `/api/admin/courses` | List all / create course |
| GET/POST | `/api/admin/faculty` | List all / create faculty |
| GET/POST | `/api/admin/batches` | List all / create batch |
| GET/POST | `/api/admin/classrooms` | List all / create classroom |
| GET/POST | `/api/admin/slots` | List all / create time slot |
| GET/POST | `/api/admin/departments` | List all / create department |
| GET/POST | `/api/admin/categories` | List all / create category |
| GET/POST | `/api/admin/users` | List all / create user |
| GET/POST | `/api/admin/faculty-course` | List all / create mapping |
| GET/POST | `/api/admin/batch-course` | List all / create assignment |

### Course Slot APIs
| Method | Route | Description |
|--------|-------|-------------|
| GET/POST | `/api/admin/course-slots` | Get config with assignments / create/update config |
| PUT | `/api/admin/course-slots/config` | Update config settings |
| POST | `/api/admin/course-slots/validate` | Validate slot assignments |

### Generation & Timetable
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/admin/generate` | Trigger timetable generation |
| GET | `/api/admin/timetables` | List all timetables |
| GET/DELETE | `/api/admin/timetables/[id]` | Get/delete specific timetable |
| POST | `/api/admin/timetables/[id]/publish` | Publish or archive timetable |
| GET | `/api/admin/soft-weights` | Get/update soft constraint weights |

### Public (authenticated) APIs
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/timetable/views` | View timetable with filters (view, batchId, facultyId, classroomId) |
| GET | `/api/timetable/export` | Download timetable as Excel file |

### CSV Import
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/admin/csv-import` | Bulk import any of 10 entity types |

---

## 20. CSV Import System

The CSV import API (`src/app/api/admin/csv-import/route.ts`) supports 10 entity types:

| Type | Required CSV Columns |
|------|---------------------|
| departments | departmentName |
| categories | categoryName |
| courses | courseCode, courseName, lectures, tutorials, labs, credits |
| faculty | facultyCode, facultyName, facultyEmail, maxLoad |
| batches | program, branch, semester, section, strength |
| classrooms | classroomName, capacity, roomType |
| slots | slotName, dayOfWeek, startTime, endTime, isBreak |
| faculty-course | facultyCode, courseCode |
| batch-course | program, branch, semester, section, courseCode, categoryName, studentsEnrolled |
| course-slots | courseCode, slotNumber |

For each type, the system:
1. Parses the CSV
2. Validates required columns exist
3. Processes each row
4. Uses upsert-like logic (create if not exists, update if exists for some types)
5. Returns success count, error count, and error details

---

## 21. Limitations & Future Work

### Current Limitations

1. **Hill-Climbing Local Optima**: The hill-climbing optimizer can get stuck at local optima. More advanced metaheuristics (simulated annealing, genetic algorithms, tabu search) could find better solutions.

2. **No Automated Slot Assignment**: Course-to-Slot assignment is manual. An algorithm could automate this based on the allocation rules.

3. **Single-Period Sessions Only**: Labs are treated as single-period events. Many universities need consecutive multi-period blocks (2-3 hours) for labs.

4. **No Student Preference Input**: The system doesn't consider individual student course selections for electives.

5. **Full Regeneration Only**: No incremental rescheduling — adding one course requires regenerating the entire timetable.

6. **SC-5 Not Computed**: The "prefer consistent time slots" soft constraint has a weight but its penalty function is not implemented in the scoring module.

7. **No Multi-Faculty Per Session**: Each session gets exactly one faculty member. Co-taught courses are not supported.

8. **No Room Feature Matching**: Beyond "classroom" vs "lab", there's no matching of specific room features (projector, whiteboard, etc.).

### Future Enhancements

1. Metaheuristic optimization (simulated annealing, genetic algorithm)
2. Automated Course Slot assignment algorithm
3. Multi-period lab session blocks
4. Student preference integration
5. Incremental rescheduling support
6. Faculty time preferences (beyond unavailability)
7. Room feature matching
8. Exam timetable generation
9. Historical data analysis for better seating estimation

---

## Appendix: Running the Application

```bash
# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma db push

# Seed the database (optional — loads sample data)
node prisma/seed.js

# Start development server
npx next dev --port 3000

# Access at http://localhost:3000
# Admin login: admin@university.edu / Admin@123
```

---

*This document describes the complete implementation of the Schedulr University Timetable Generation Platform as of November 2026. All algorithm descriptions, data structures, constraint specifications, and feature descriptions are derived directly from the actual source code.*
