# Schedulr — Automated University Timetable Generator

**Schedulr** is a web-based university timetable generation and management platform built with Next.js 16, TypeScript, Prisma, and PostgreSQL. It automates weekly academic scheduling around both **Course Slot–based atomic scheduling** and **individual session scheduling**, enforcing hard constraints while optimizing schedule quality across configurable soft constraints.

---

## Key Features

- **Dual-Mode Scheduling Engine** (`src/lib/engine/`)
  - **Course Slot Mode:** Schedules administrator-defined Course Slots as atomic units into weekly time periods, supporting multi-batch room sharing, day-spread preferences, and best-effort placement with conflict reporting.
  - **Individual-Session Mode:** Two-phase Constraint Satisfaction Problem (CSP) greedy placement (most-constrained-first) followed by stochastic hill-climbing optimization (up to 500 iterations) with a normalized `0–100` quality score.
- **Pre-Generation Validation & Conflict Reporting:** Validates faculty mappings, room capacities/types, faculty maximum loads, and slot-level conflicts prior to scheduling, logging any unplaced sessions as explicit conflict reports.
- **Academic Data & Slot Configuration:** Full CRUD management for Departments, Categories, Batches, Courses (`L-T-P-C`), Faculty, Classrooms, Time Slots, Faculty–Course mappings, Batch–Course assignments, and dynamic Course Slot configurations.
- **Bulk CSV Import (10 Entity Types):** Upload, validate, preview, and import `departments`, `categories`, `courses`, `faculty`, `batches`, `classrooms`, `slots`, `faculty-course`, `batch-course`, and `course-slots` with row-level error reporting.
- **Timetable Management & Views:** Draft/publish/archive lifecycle; interactive grid views (**Complete**, **Batch-wise**, **Faculty-wise**, **Room-wise**) with Course Slot color coding and merged multi-batch course cards.
- **Excel Export:** Export any timetable view to a formatted `.xlsx` workbook via ExcelJS.
- **Role-Based Access Control:** Admin, Faculty, and Student roles backed by NextAuth v5, bcrypt password hashing, and route-level authorization.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router, Turbopack), React 19 |
| **Language** | TypeScript 5 |
| **Styling** | Tailwind CSS 4 |
| **Database & ORM** | PostgreSQL (Neon / Vercel) + Prisma 5.22 |
| **Authentication** | NextAuth v5 + bcryptjs |
| **Import / Export** | PapaParse, ExcelJS |

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Installation & Setup

```bash
# Install dependencies
npm install

# Configure environment variables
cp .env.example .env

# Sync Prisma schema with PostgreSQL and generate client
npx prisma db push

# Seed initial academic data (optional)
npm run seed

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

See [`.env.example`](.env.example):

```env
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
AUTH_SECRET="replace-with-random-secret-min-32-characters"
NEXTAUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST="true"
ADMIN_EMAILS="admin@example.com"
FACULTY_EMAIL_ALLOWLIST="faculty1@example.com,faculty2@example.com"
NODE_ENV="development"
```

---

## Project Structure

```text
├── prisma/
│   └── schema.prisma              # Database schema (18 models)
└── src/
    ├── app/
    │   ├── (auth)/                # Login & registration pages
    │   ├── (dashboard)/
    │   │   ├── admin/             # Admin management, Course Slots, CSV import, generation
    │   │   ├── faculty/           # Faculty dashboard & profile
    │   │   ├── student/           # Student dashboard
    │   │   └── timetable/         # Interactive timetable grid views
    │   └── api/
    │       ├── admin/             # Protected admin CRUD, CSV import, generation & slot APIs
    │       ├── timetable/         # View queries & Excel export
    │       ├── auth/              # NextAuth route handlers
    │       ├── register/          # User registration
    │       └── profile/           # User profile updates
    ├── components/                # Shared UI components
    ├── lib/
    │   ├── engine/
    │   │   ├── types.ts           # Scheduling request/result types
    │   │   ├── validator.ts       # Pre-generation input & slot validation
    │   │   ├── scheduler.ts       # Slot-based & CSP + hill-climbing schedulers
    │   │   └── scoring.ts         # Soft-constraint penalty & quality scoring
    │   ├── auth.ts                # NextAuth configuration
    │   ├── auth-utils.ts          # Password hashing & role assignment
    │   └── prisma.ts              # Prisma client singleton
    └── middleware.ts              # Route protection
```

---

## Constraints Overview

- **Hard Constraints:** Faculty, batch, and room non-overlap; room capacity and room type (`classroom` vs. `lab`) matching; faculty maximum weekly load; unavailability windows; and single-course-per-faculty within a Course Slot.
- **Soft Constraints (Weighted `0–100` Quality Score):** Same-category grouping (`SC-1`), faculty idle gap minimization (`SC-2`), first/last period avoidance (`SC-3`), multi-day session distribution (`SC-4`), batch room-change minimization (`SC-6`), consecutive period limits (`SC-7`), and faculty daily workload balance (`SC-8`).

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint |
| `npm run seed` | Seed sample data (`prisma/seed.ts`) |

---

## License

Academic project developed at Dhirubhai Ambani University (DA-IICT).
