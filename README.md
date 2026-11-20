# University Timetable Generator (TTG)

A professional web-based **University Timetable Management and Generation System** built with Next.js 16, Prisma, and SQLite.

## Features

### 🔐 Authentication & Authorization (3 Roles)

| Role | Access |
|------|--------|
| **Admin** | Full CRUD on all data, user management, CSV import, timetable generation/publishing, Excel export |
| **Faculty** | View published timetables, edit own profile (name/email only), change password |
| **Student** | View published timetables, download Excel exports (read-only) |

**Security policies:**
- Users **never** choose their own role during registration — all registrations default to Student
- Admin accounts are predefined via `ADMIN_EMAILS` environment variable
- Faculty accounts are created automatically when registering with an email in `FACULTY_EMAIL_ALLOWLIST`, or promoted by Admin
- Role is enforced on **every** backend API route — not just UI hiding
- Secure password hashing with bcrypt
- NextAuth v5 session management with JWT

### 📊 Academic Master Data Management

Full CRUD with inline editing for:
- **Departments** — university departments
- **Categories** — course categories (Core, Elective, Lab)
- **Batches** — program, branch, semester, section, strength
- **Courses** — course code, name, L-T-P-C credit structure
- **Faculty** — faculty code, name, email, maximum teaching load
- **Classrooms** — name, capacity, room type (classroom/lab)
- **Time Slots** — slot name, day of week, start/end time, break flag
- **Faculty-Course Mapping** — which faculty can teach which courses
- **Batch-Course Assignment** — which batches take which courses, with category and enrollment

### 📄 CSV Import

Bulk import for all 8 entity types with:
- Downloadable CSV templates
- Header and data validation
- Duplicate detection
- Foreign-key reference checking
- Row-level error reporting
- Preview before committing
- Import summary (created/skipped/errors)

### ⚡ Timetable Generation Engine

**Algorithm:** Constraint Satisfaction Problem (CSP) with greedy most-constrained-first placement + Hill-Climbing optimization.

**Hard Constraints Enforced:**
- Faculty cannot teach two sessions in the same slot
- Batch cannot attend two sessions in the same slot
- Room cannot host two sessions in the same slot
- Faculty teaches only allocated/eligible subjects
- Faculty max teaching load not exceeded
- Required weekly sessions (L-T-P) satisfied
- Room capacity ≥ batch strength
- Room type respected (lab vs classroom)
- Faculty/room unavailability respected
- Working days and valid slots respected
- Fixed/preassigned sessions remain fixed

**Soft Constraints Optimized:**
- SC-1: Same category courses in same slots
- SC-2: Minimize faculty idle gaps
- SC-3: Avoid first/last slots of day
- SC-4: Distribute sessions across days
- SC-5: Prefer consistent time slots
- SC-6: Minimize room changes per batch
- SC-7: Avoid excessive consecutive periods
- SC-8: Balance faculty workload across days

### 📋 Timetable Views

4 views available to all authenticated users:
- **Complete** — all entries in a grid (Day × Time Slot)
- **Batch-wise** — filtered by selected batch
- **Faculty-wise** — filtered by selected faculty member
- **Room-wise** — filtered by selected classroom

Color-coded by session type: Lecture (indigo), Tutorial (teal), Lab (purple).

### 📥 Excel Export

Download any timetable view as a styled `.xlsx` file with:
- Color-coded cells by session type
- Merged day headers
- Proper column widths and text wrapping
- Group-by-entity layout

### 👥 Admin User Management

- Search, filter, and paginate users
- View roles and account status
- Promote/demote users (Student ↔ Faculty)
- Disable/enable accounts
- Protection against demoting the last active Admin

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| ORM | Prisma 5.22 |
| Database | SQLite |
| Auth | NextAuth v5 |
| Excel | ExcelJS |

## Getting Started

### Prerequisites
- Node.js 18+ (tested with Node 24)
- npm

### Installation

```bash
# Clone or navigate to the project
cd time-table-generator-new

# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Push database schema
npx prisma db push

# Seed demo data
npx tsx prisma/seed.ts

# Start development server
npx next dev --port 3000
```

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@university.edu | Admin@123 |
| Faculty | faculty1@university.edu | Faculty@123 |
| Student | student@university.edu | Student@123 |

### Environment Variables

```env
DATABASE_URL="file:./dev.db"
NEXTAUTH_SECRET="your-secret-key-change-in-production"
NEXTAUTH_URL="http://localhost:3000"
ADMIN_EMAILS="admin@university.edu"
FACULTY_EMAIL_ALLOWLIST="faculty1@university.edu,faculty2@university.edu"
```

## Project Structure

```
src/
├── app/
│   ├── (auth)/              # Login and Register pages
│   ├── (dashboard)/
│   │   ├── admin/           # Admin pages (13 modules)
│   │   ├── faculty/         # Faculty dashboard + profile
│   │   ├── student/         # Student dashboard
│   │   └── timetable/       # Timetable grid view (all roles)
│   └── api/
│       ├── admin/           # Protected admin API routes
│       │   ├── departments/ # CRUD + [id]
│       │   ├── categories/  # CRUD + [id]
│       │   ├── batches/     # CRUD + [id]
│       │   ├── courses/     # CRUD + [id]
│       │   ├── faculty/     # CRUD + [id]
│       │   ├── classrooms/  # CRUD + [id]
│       │   ├── slots/       # CRUD + [id]
│       │   ├── faculty-course/ # Mapping CRUD
│       │   ├── batch-course/   # Assignment CRUD
│       │   ├── csv-import/     # CSV validation & import
│       │   ├── generate/       # Timetable generation
│       │   ├── timetable/      # Timetable management + [id]
│       │   └── users/          # User management + [id]
│       ├── timetable/
│       │   ├── views/       # Timetable query (all roles)
│       │   └── export/      # Excel export (all roles)
│       ├── auth/            # NextAuth handlers
│       ├── register/        # User registration
│       └── profile/         # Profile update
├── lib/
│   ├── auth.ts              # NextAuth v5 config
│   ├── auth-utils.ts        # Role determination, hashing
│   ├── prisma.ts            # Prisma client singleton
│   ├── api-response.ts      # Standardized API responses
│   └── engine/
│       ├── types.ts         # Engine type definitions
│       ├── validator.ts     # Pre-generation validation
│       ├── scheduler.ts     # CSP + Hill-climbing engine
│       └── scoring.ts       # Soft constraint scoring
└── middleware.ts            # Route protection
```

## Usage Guide

### Step-by-step (Admin)

1. **Login** as Admin
2. **Set up master data:** Departments → Categories → Courses (L-T-P-C) → Batches → Classrooms → Time Slots
3. **Create mappings:** Faculty-Course (who teaches what) → Batch-Course (who takes what)
4. **Or import via CSV:** Use the CSV Import page with templates
5. **Generate timetable:** Go to Generate, enter name/term, click Generate
6. **Review results:** Check quality score, unscheduled sessions, conflicts
7. **Publish:** Go to Timetable Management, click Publish
8. **View:** Go to View Timetable to see grid with all 4 views
9. **Export:** Click Export Excel to download .xlsx

### Faculty & Students

- Login → View Timetable → Select view (Complete/Batch/Faculty/Room) → Export Excel
- Faculty can also edit their own name/email under Profile

## API Reference

All admin routes require authentication with `role: admin`. Timetable view/export routes require any authenticated user.

| Method | Route | Description |
|--------|-------|-------------|
| POST | /api/register | Register (auto-Student) |
| GET/POST | /api/admin/departments | List/Create departments |
| PUT/DELETE | /api/admin/departments/[id] | Update/Delete department |
| GET/POST | /api/admin/categories | List/Create categories |
| GET/POST | /api/admin/batches | List/Create batches |
| GET/POST | /api/admin/courses | List/Create courses |
| GET/POST | /api/admin/faculty | List/Create faculty |
| GET/POST | /api/admin/classrooms | List/Create classrooms |
| GET/POST | /api/admin/slots | List/Create slots |
| GET/POST/DELETE | /api/admin/faculty-course | Faculty-Course mapping |
| GET/POST/DELETE | /api/admin/batch-course | Batch-Course assignment |
| POST | /api/admin/csv-import | CSV validate/import |
| POST | /api/admin/generate | Generate timetable |
| GET | /api/admin/timetable | List timetables |
| GET/PUT/DELETE | /api/admin/timetable/[id] | View/Publish/Delete |
| GET | /api/timetable/views | Query timetable entries |
| GET | /api/timetable/export | Download Excel |

## License

University project — internal use.
