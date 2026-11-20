import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { successResponse, errorResponse } from '@/lib/api-response';
import { NextRequest } from 'next/server';

interface CsvRow { [key: string]: string }
interface RowError { row: number; field: string; issue: string; value?: string }

function parseCsv(text: string): { headers: string[]; rows: CsvRow[] } {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    const row: CsvRow = {};
    headers.forEach((h, idx) => { row[h] = vals[idx] || ''; });
    rows.push(row);
  }
  return { headers, rows };
}

const ENTITY_CONFIGS: Record<string, {
  requiredHeaders: string[];
  validate: (row: CsvRow, idx: number) => RowError[];
  import: (rows: CsvRow[]) => Promise<{ created: number; skipped: number; errors: RowError[] }>;
}> = {
  departments: {
    requiredHeaders: ['Department Name'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Department Name']?.trim()) errors.push({ row: idx, field: 'Department Name', issue: 'Required' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const name = rows[i]['Department Name'].trim();
        const existing = await prisma.department.findUnique({ where: { departmentName: name } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Department Name', issue: 'Already exists', value: name }); continue; }
        await prisma.department.create({ data: { departmentName: name } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  categories: {
    requiredHeaders: ['Category Name'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Category Name']?.trim()) errors.push({ row: idx, field: 'Category Name', issue: 'Required' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const name = rows[i]['Category Name'].trim();
        const existing = await prisma.category.findUnique({ where: { categoryName: name } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Category Name', issue: 'Already exists', value: name }); continue; }
        await prisma.category.create({ data: { categoryName: name } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  courses: {
    requiredHeaders: ['Course Code', 'Course Name', 'L', 'T', 'P', 'C'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Course Code']?.trim()) errors.push({ row: idx, field: 'Course Code', issue: 'Required' });
      if (!row['Course Name']?.trim()) errors.push({ row: idx, field: 'Course Name', issue: 'Required' });
      for (const f of ['L', 'T', 'P', 'C']) {
        if (row[f] && isNaN(parseInt(row[f]))) errors.push({ row: idx, field: f, issue: 'Must be a number', value: row[f] });
      }
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const code = rows[i]['Course Code'].trim();
        const existing = await prisma.course.findUnique({ where: { courseCode: code } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Course Code', issue: 'Already exists', value: code }); continue; }
        await prisma.course.create({ data: { courseCode: code, courseName: rows[i]['Course Name'].trim(), lectures: parseInt(rows[i]['L']) || 0, tutorials: parseInt(rows[i]['T']) || 0, labs: parseInt(rows[i]['P']) || 0, credits: parseInt(rows[i]['C']) || 0 } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  faculty: {
    requiredHeaders: ['Faculty Code', 'Faculty Name'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Faculty Code']?.trim()) errors.push({ row: idx, field: 'Faculty Code', issue: 'Required' });
      if (!row['Faculty Name']?.trim()) errors.push({ row: idx, field: 'Faculty Name', issue: 'Required' });
      if (row['Max Load'] && isNaN(parseInt(row['Max Load']))) errors.push({ row: idx, field: 'Max Load', issue: 'Must be a number' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const code = rows[i]['Faculty Code'].trim();
        const existing = await prisma.faculty.findUnique({ where: { facultyCode: code } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Faculty Code', issue: 'Already exists', value: code }); continue; }
        await prisma.faculty.create({ data: { facultyCode: code, facultyName: rows[i]['Faculty Name'].trim(), facultyEmail: rows[i]['Faculty Email']?.trim() || null, maxLoad: parseInt(rows[i]['Max Load']) || 20 } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  batches: {
    requiredHeaders: ['Program', 'Branch', 'Semester'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Program']?.trim()) errors.push({ row: idx, field: 'Program', issue: 'Required' });
      if (!row['Branch']?.trim()) errors.push({ row: idx, field: 'Branch', issue: 'Required' });
      if (!row['Semester']?.trim() || isNaN(parseInt(row['Semester']))) errors.push({ row: idx, field: 'Semester', issue: 'Must be a number' });
      if (row['Strength'] && isNaN(parseInt(row['Strength']))) errors.push({ row: idx, field: 'Strength', issue: 'Must be a number' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const existing = await prisma.batch.findFirst({ where: { program: r['Program'].trim(), branch: r['Branch'].trim(), semester: parseInt(r['Semester']), section: r['Section']?.trim() || null } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Program+Branch+Semester+Section', issue: 'Already exists' }); continue; }
        await prisma.batch.create({ data: { program: r['Program'].trim(), branch: r['Branch'].trim(), semester: parseInt(r['Semester']), section: r['Section']?.trim() || null, strength: parseInt(r['Strength']) || 0 } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  classrooms: {
    requiredHeaders: ['Classroom Name', 'Capacity', 'Room Type'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Classroom Name']?.trim()) errors.push({ row: idx, field: 'Classroom Name', issue: 'Required' });
      if (!row['Capacity'] || isNaN(parseInt(row['Capacity']))) errors.push({ row: idx, field: 'Capacity', issue: 'Must be a positive number' });
      if (row['Room Type'] && !['classroom', 'lab'].includes(row['Room Type'].toLowerCase())) errors.push({ row: idx, field: 'Room Type', issue: 'Must be "classroom" or "lab"' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const name = rows[i]['Classroom Name'].trim();
        const existing = await prisma.classroom.findUnique({ where: { classroomName: name } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Classroom Name', issue: 'Already exists', value: name }); continue; }
        await prisma.classroom.create({ data: { classroomName: name, capacity: parseInt(rows[i]['Capacity']) || 1, roomType: rows[i]['Room Type']?.toLowerCase() || 'classroom' } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  slots: {
    requiredHeaders: ['Slot Name', 'Day of Week', 'Start Time', 'End Time'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Slot Name']?.trim()) errors.push({ row: idx, field: 'Slot Name', issue: 'Required' });
      if (!row['Day of Week']?.trim()) errors.push({ row: idx, field: 'Day of Week', issue: 'Required' });
      if (!row['Start Time']?.trim()) errors.push({ row: idx, field: 'Start Time', issue: 'Required' });
      if (!row['End Time']?.trim()) errors.push({ row: idx, field: 'End Time', issue: 'Required' });
      const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      if (row['Day of Week'] && !validDays.includes(row['Day of Week'].trim())) errors.push({ row: idx, field: 'Day of Week', issue: `Must be one of: ${validDays.join(', ')}` });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const existing = await prisma.slot.findFirst({ where: { dayOfWeek: r['Day of Week'].trim(), startTime: r['Start Time'].trim(), endTime: r['End Time'].trim() } });
        if (existing) { skipped++; errors.push({ row: i + 2, field: 'Day+Time', issue: 'Slot already exists' }); continue; }
        await prisma.slot.create({ data: { slotName: r['Slot Name'].trim(), dayOfWeek: r['Day of Week'].trim(), startTime: r['Start Time'].trim(), endTime: r['End Time'].trim(), isBreak: r['Is Break']?.toLowerCase() === 'true' || r['Is Break'] === '1' || false } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  'faculty-course': {
    requiredHeaders: ['Faculty Code', 'Course Code'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Faculty Code']?.trim()) errors.push({ row: idx, field: 'Faculty Code', issue: 'Required' });
      if (!row['Course Code']?.trim()) errors.push({ row: idx, field: 'Course Code', issue: 'Required' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const fCode = rows[i]['Faculty Code'].trim();
        const cCode = rows[i]['Course Code'].trim();
        const faculty = await prisma.faculty.findUnique({ where: { facultyCode: fCode } });
        if (!faculty) { errors.push({ row: i + 2, field: 'Faculty Code', issue: 'Faculty not found', value: fCode }); continue; }
        const course = await prisma.course.findUnique({ where: { courseCode: cCode } });
        if (!course) { errors.push({ row: i + 2, field: 'Course Code', issue: 'Course not found', value: cCode }); continue; }
        const existing = await prisma.facultyCourse.findFirst({ where: { facultyId: faculty.id, courseId: course.id } });
        if (existing) { skipped++; continue; }
        await prisma.facultyCourse.create({ data: { facultyId: faculty.id, courseId: course.id } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  'batch-course': {
    requiredHeaders: ['Course Code', 'Program', 'Branch', 'Semester'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Course Code']?.trim()) errors.push({ row: idx, field: 'Course Code', issue: 'Required' });
      if (!row['Program']?.trim()) errors.push({ row: idx, field: 'Program', issue: 'Required' });
      if (!row['Branch']?.trim()) errors.push({ row: idx, field: 'Branch', issue: 'Required' });
      if (!row['Semester']?.trim() || isNaN(parseInt(row['Semester']))) errors.push({ row: idx, field: 'Semester', issue: 'Must be a number' });
      if (row['Students Enrolled'] && isNaN(parseInt(row['Students Enrolled']))) errors.push({ row: idx, field: 'Students Enrolled', issue: 'Must be a number' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const course = await prisma.course.findUnique({ where: { courseCode: r['Course Code'].trim() } });
        if (!course) { errors.push({ row: i + 2, field: 'Course Code', issue: 'Course not found', value: r['Course Code'] }); continue; }
        const batch = await prisma.batch.findFirst({ where: { program: r['Program'].trim(), branch: r['Branch'].trim(), semester: parseInt(r['Semester']), section: r['Section']?.trim() || null } });
        if (!batch) { errors.push({ row: i + 2, field: 'Batch', issue: 'Batch not found', value: `${r['Program']} ${r['Branch']} Sem-${r['Semester']}` }); continue; }
        let categoryId: string | null = null;
        if (r['Category']?.trim()) {
          let cat = await prisma.category.findUnique({ where: { categoryName: r['Category'].trim() } });
          if (!cat) { cat = await prisma.category.create({ data: { categoryName: r['Category'].trim() } }); }
          categoryId = cat.id;
        }
        const existing = await prisma.batchCourse.findFirst({ where: { courseId: course.id, batchId: batch.id } });
        if (existing) { skipped++; continue; }
        await prisma.batchCourse.create({ data: { courseId: course.id, batchId: batch.id, categoryId, studentsEnrolled: parseInt(r['Students Enrolled']) || 0 } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
  'course-slots': {
    requiredHeaders: ['Course Code', 'Slot Number'],
    validate: (row, idx) => {
      const errors: RowError[] = [];
      if (!row['Course Code']?.trim()) errors.push({ row: idx, field: 'Course Code', issue: 'Required' });
      if (!row['Slot Number']?.trim() || isNaN(parseInt(row['Slot Number']))) errors.push({ row: idx, field: 'Slot Number', issue: 'Must be a number' });
      return errors;
    },
    import: async (rows) => {
      let created = 0, skipped = 0;
      const errors: RowError[] = [];
      // Get or create active config
      let config = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
      const maxSlot = Math.max(...rows.map(r => parseInt(r['Slot Number']) || 0), 8);
      if (!config) {
        config = await prisma.courseSlotConfig.create({ data: { totalSlots: maxSlot, name: 'Imported Config', isActive: true } });
      } else if (config.totalSlots < maxSlot) {
        config = await prisma.courseSlotConfig.update({ where: { id: config.id }, data: { totalSlots: maxSlot } });
      }
      for (let i = 0; i < rows.length; i++) {
        const cCode = rows[i]['Course Code'].trim();
        const slotNum = parseInt(rows[i]['Slot Number']);
        const course = await prisma.course.findUnique({ where: { courseCode: cCode } });
        if (!course) { errors.push({ row: i + 2, field: 'Course Code', issue: 'Course not found', value: cCode }); continue; }
        const existing = await prisma.courseSlotAssignment.findUnique({ where: { configId_courseId: { configId: config.id, courseId: course.id } } });
        if (existing) { skipped++; continue; }
        await prisma.courseSlotAssignment.create({ data: { configId: config.id, courseId: course.id, slotNumber: slotNum } });
        created++;
      }
      return { created, skipped, errors };
    },
  },
};

// POST: Validate and import CSV
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== 'admin') return errorResponse('Forbidden', 403);

  try {
    const formData = await req.formData();
    const entityType = formData.get('entityType') as string;
    const file = formData.get('file') as File | null;
    const action = formData.get('action') as string || 'validate'; // 'validate' or 'import'

    if (!entityType || !ENTITY_CONFIGS[entityType]) {
      return errorResponse(`Invalid entity type. Valid types: ${Object.keys(ENTITY_CONFIGS).join(', ')}`, 400);
    }
    if (!file) return errorResponse('CSV file is required', 400);

    const text = await file.text();
    const { headers, rows } = parseCsv(text);
    const config = ENTITY_CONFIGS[entityType];

    // Check required headers
    const missingHeaders = config.requiredHeaders.filter(h => !headers.includes(h));
    if (missingHeaders.length > 0) {
      return errorResponse(`Missing required headers: ${missingHeaders.join(', ')}. Expected: ${config.requiredHeaders.join(', ')}`, 400);
    }

    if (rows.length === 0) return errorResponse('CSV file has no data rows', 400);

    // Validate all rows
    const allErrors: RowError[] = [];
    for (let i = 0; i < rows.length; i++) {
      allErrors.push(...config.validate(rows[i], i + 2));
    }

    if (action === 'validate') {
      return successResponse({
        entityType,
        totalRows: rows.length,
        validRows: rows.length - new Set(allErrors.map(e => e.row)).size,
        errors: allErrors,
        headers,
        preview: rows.slice(0, 5),
        ready: allErrors.length === 0,
      });
    }

    // Import action
    if (allErrors.length > 0) {
      return errorResponse('Fix validation errors before importing', 422);
    }

    const result = await config.import(rows);
    return successResponse({
      entityType,
      totalRows: rows.length,
      created: result.created,
      skipped: result.skipped,
      errors: result.errors,
    });
  } catch (e) {
    console.error('CSV import error:', e);
    return errorResponse('CSV import failed: ' + (e instanceof Error ? e.message : 'Unknown error'), 500);
  }
}
