/**
 * Seed script: Extracts ALL data from the example timetable Excel file
 * and populates the database with real university data.
 * 
 * Run: npx tsx prisma/seed-from-excel.ts
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';

const prisma = new PrismaClient();

const EXCEL_PATH = 'C:/Users/ASUS/.gemini/antigravity/brain/af044b4b-66ff-4d2a-9355-f9a2170c5c02/.user_uploaded/media_1795118152769_8c378e04.xlsx';

// Slot schedule from the Slots sheet
const SLOT_SCHEDULE: Record<string, Record<string, string>> = {
  '08:00': { Monday: 'Slot-1', Tuesday: 'Slot-3', Wednesday: 'Free-Slot', Thursday: 'Slot-8', Friday: 'Slot-4' },
  '09:00': { Monday: 'Slot-5', Tuesday: 'Slot-7', Wednesday: 'Slot-6', Thursday: 'Slot-2', Friday: 'Slot-1' },
  '10:00': { Monday: 'Slot-4', Tuesday: 'Slot-2', Wednesday: 'Slot-4', Thursday: 'Slot-5', Friday: 'Slot-8' },
  '11:00': { Monday: 'Slot-7', Tuesday: 'Slot-8', Wednesday: 'Slot-1', Thursday: 'Slot-7', Friday: 'Slot-2' },
  '12:00': { Monday: 'Slot-6', Tuesday: 'Slot-5', Wednesday: 'Slot-3', Thursday: 'Slot-6', Friday: 'Slot-3' },
  '14:00': { Monday: 'Lab', Tuesday: 'Lab', Wednesday: 'Lab', Thursday: 'Lab', Friday: 'Lab' },
  '15:00': { Monday: 'Lab', Tuesday: 'Lab', Wednesday: 'Lab', Thursday: 'Lab', Friday: 'Lab' },
};

function parseBatch(raw: string): { program: string; branch: string; semester: number; section: string | null } | null {
  // e.g., "BTech Sem-II (ICT + CS)", "MTech Sem-II (ICT-ML)", "MSc Sem-II (DS)"
  const m = raw.match(/^(BTech|Btech|MTech|MSc)\s+Sem-([IVXL]+)\s*(?:\((.+?)\))?$/i);
  if (!m) return null;
  const program = m[1].charAt(0).toUpperCase() + m[1].slice(1).replace(/tech/i, 'Tech').replace(/sc/i, 'Sc');
  const romanMap: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
  const semester = romanMap[m[2]] || parseInt(m[2]) || 0;
  const branch = m[3]?.trim() || 'General';
  return { program, branch, semester, section: null };
}

function parseLTPC(ltpc: string): { L: number; T: number; P: number; C: number } {
  const parts = ltpc.split('-').map(Number);
  return { L: parts[0] || 0, T: parts[1] || 0, P: parts[2] || 0, C: parts[3] || 0 };
}

function normalizeRoom(room: string): string {
  if (room === 'LT3') return 'LT-3';
  return room.trim();
}

function isSlotName(s: string): boolean {
  return /^Slot-\d+$/i.test(s) || s === 'Free-Slot' || s === 'Lab';
}

async function main() {
  console.log('🗑️  Clearing existing data...');
  await prisma.timetableEntry.deleteMany();
  await prisma.conflictReport.deleteMany();
  await prisma.timetable.deleteMany();
  await prisma.facultyCourse.deleteMany();
  await prisma.batchCourse.deleteMany();
  await prisma.facultyUnavailability.deleteMany();
  await prisma.roomUnavailability.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.classroom.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.course.deleteMany();
  await prisma.batch.deleteMany();
  await prisma.category.deleteMany();
  await prisma.department.deleteMany();
  await prisma.softConstraintWeight.deleteMany();

  // ── 1. Read Excel ──
  console.log('📊 Reading Excel file...');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(EXCEL_PATH);
  const sheet = wb.getWorksheet('Time-Table')!;

  // ── 2. Extract unique entities ──
  const batchSet = new Map<string, { program: string; branch: string; semester: number }>();
  const courseMap = new Map<string, { name: string; L: number; T: number; P: number; C: number; category: string }>();
  const facultySet = new Set<string>();
  const roomSet = new Map<string, string>(); // normalized name -> room type
  const categorySet = new Set<string>();
  const batchCourseSet = new Set<string>();
  const facultyCourseSet = new Set<string>();

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  // Day column blocks: Mon=4-9, Tue=11-16, Wed=18-23, Thu=25-30, Fri=32-37
  const dayBlocks: [string, number][] = [['Monday', 4], ['Tuesday', 11], ['Wednesday', 18], ['Thursday', 25], ['Friday', 32]];

  for (let r = 7; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const batchRaw = row.getCell(2).value ? String(row.getCell(2).value).trim() : '';
    if (!batchRaw) continue;
    
    const parsed = parseBatch(batchRaw);
    if (parsed) {
      const key = `${parsed.program}|${parsed.branch}|${parsed.semester}`;
      if (!batchSet.has(key)) batchSet.set(key, parsed);
    }

    for (const [, startCol] of dayBlocks) {
      const code = row.getCell(startCol).value ? String(row.getCell(startCol).value).trim() : '';
      const name = row.getCell(startCol + 1).value ? String(row.getCell(startCol + 1).value).trim() : '';
      const ltpc = row.getCell(startCol + 2).value ? String(row.getCell(startCol + 2).value).trim() : '';
      const cat = row.getCell(startCol + 3).value ? String(row.getCell(startCol + 3).value).trim() : '';
      const fac = row.getCell(startCol + 4).value ? String(row.getCell(startCol + 4).value).trim() : '';
      const room = row.getCell(startCol + 5).value ? String(row.getCell(startCol + 5).value).trim() : '';

      // Skip slot labels
      if (!code || isSlotName(code) || code.length > 20 || code.length < 2) continue;

      // Clean course name (remove section info for dedup)
      const cleanName = name.replace(/\s*\(Sec\s*[A-Z]\)\s*/gi, '').trim();
      
      if (!courseMap.has(code) && ltpc.includes('-')) {
        const { L, T, P, C } = parseLTPC(ltpc);
        courseMap.set(code, { name: cleanName || code, L, T, P, C, category: cat });
      }

      if (cat && !isSlotName(cat)) categorySet.add(cat);
      if (fac && !isSlotName(fac)) {
        // Handle combined faculty like "RP/YA", "SS/VS"
        const facCodes = fac.split('/').map(f => f.trim());
        for (const fc of facCodes) {
          if (fc && fc.length <= 5) {
            facultySet.add(fc);
            facultyCourseSet.add(`${fc}::${code}`);
          }
        }
      }
      if (room && !isSlotName(room)) {
        const norm = normalizeRoom(room);
        const type = norm.startsWith('LT') || norm.startsWith('CEP1') ? 'classroom' : 
                     norm.includes('LAB') || norm.includes('Lab') ? 'lab' : 'classroom';
        roomSet.set(norm, type);
      }
      if (parsed) batchCourseSet.add(`${parsed.program}|${parsed.branch}|${parsed.semester}::${code}`);
    }
  }

  // ── 3. Create Departments ──
  console.log('🏛️  Creating departments...');
  const deptNames = ['Institute of Technology', 'Institute of Science', 'Institute of Humanities'];
  for (const name of deptNames) {
    await prisma.department.create({ data: { departmentName: name } });
  }

  // ── 4. Create Categories ──
  console.log('📂 Creating categories...');
  const catDbMap = new Map<string, string>();
  for (const cat of categorySet) {
    const created = await prisma.category.create({ data: { categoryName: cat } });
    catDbMap.set(cat, created.id);
  }
  console.log(`   ${categorySet.size} categories`);

  // ── 5. Create Courses ──
  console.log('📚 Creating courses...');
  const courseDbMap = new Map<string, string>();
  for (const [code, info] of courseMap) {
    const created = await prisma.course.create({
      data: { courseCode: code, courseName: info.name, lectures: info.L, tutorials: info.T, labs: info.P, credits: info.C },
    });
    courseDbMap.set(code, created.id);
  }
  console.log(`   ${courseMap.size} courses`);

  // ── 6. Create Batches ──
  console.log('🎓 Creating batches...');
  const batchDbMap = new Map<string, string>();
  for (const [key, info] of batchSet) {
    const created = await prisma.batch.create({
      data: { program: info.program, branch: info.branch, semester: info.semester, section: null, strength: 60 },
    });
    batchDbMap.set(key, created.id);
  }
  console.log(`   ${batchSet.size} batches`);

  // ── 7. Create Faculty ──
  console.log('👨‍🏫 Creating faculty...');
  const facultyDbMap = new Map<string, string>();
  for (const code of facultySet) {
    const created = await prisma.faculty.create({
      data: { facultyCode: code, facultyName: `Prof. ${code}`, maxLoad: 25 },
    });
    facultyDbMap.set(code, created.id);
  }
  console.log(`   ${facultySet.size} faculty members`);

  // ── 8. Create Classrooms ──
  console.log('🏫 Creating classrooms...');
  for (const [name, type] of roomSet) {
    await prisma.classroom.create({
      data: { classroomName: name, capacity: name.startsWith('LT') ? 200 : 60, roomType: type },
    });
  }
  console.log(`   ${roomSet.size} classrooms`);

  // ── 9. Create Time Slots ──
  console.log('⏰ Creating time slots...');
  const times = ['08:00', '09:00', '10:00', '11:00', '12:00', '14:00', '15:00'];
  const endTimes: Record<string, string> = { '08:00': '08:50', '09:00': '09:50', '10:00': '10:50', '11:00': '11:50', '12:00': '12:50', '14:00': '14:50', '15:00': '15:50' };
  let slotCount = 0;
  for (const day of DAYS) {
    for (const time of times) {
      const slotName = SLOT_SCHEDULE[time]?.[day] || 'Free-Slot';
      const isBreak = time === '14:00' || time === '15:00' || slotName === 'Free-Slot';
      await prisma.slot.create({
        data: { slotName, dayOfWeek: day, startTime: time, endTime: endTimes[time], isBreak },
      });
      slotCount++;
    }
  }
  // Add lunch break
  for (const day of DAYS) {
    await prisma.slot.create({
      data: { slotName: 'Lunch', dayOfWeek: day, startTime: '13:00', endTime: '13:50', isBreak: true },
    });
    slotCount++;
  }
  console.log(`   ${slotCount} time slots`);

  // ── 10. Create Faculty-Course Mappings ──
  console.log('🔗 Creating faculty-course mappings...');
  let fcCount = 0;
  for (const key of facultyCourseSet) {
    const [facCode, courseCode] = key.split('::');
    const facId = facultyDbMap.get(facCode);
    const courseId = courseDbMap.get(courseCode);
    if (facId && courseId) {
      try {
        await prisma.facultyCourse.create({ data: { facultyId: facId, courseId } });
        fcCount++;
      } catch { /* duplicate */ }
    }
  }
  console.log(`   ${fcCount} mappings`);

  // ── 11. Create Batch-Course Assignments ──
  console.log('📋 Creating batch-course assignments...');
  let bcCount = 0;
  for (const key of batchCourseSet) {
    const [batchKey, courseCode] = key.split('::');
    const batchId = batchDbMap.get(batchKey);
    const courseId = courseDbMap.get(courseCode);
    const courseInfo = courseMap.get(courseCode);
    const catId = courseInfo?.category ? catDbMap.get(courseInfo.category) : null;
    if (batchId && courseId) {
      try {
        await prisma.batchCourse.create({
          data: { batchId, courseId, categoryId: catId || null, studentsEnrolled: 60 },
        });
        bcCount++;
      } catch { /* duplicate */ }
    }
  }
  console.log(`   ${bcCount} assignments`);

  // ── 12. Soft Constraint Weights ──
  console.log('⚖️  Creating soft constraint weights...');
  const weights = [
    { constraintKey: 'SC-1', constraintName: 'Same Category Same Slot', weight: 1.0 },
    { constraintKey: 'SC-2', constraintName: 'Minimize Faculty Idle Gaps', weight: 1.5 },
    { constraintKey: 'SC-3', constraintName: 'Avoid First/Last Slot', weight: 0.8 },
    { constraintKey: 'SC-4', constraintName: 'Distribute Sessions Across Days', weight: 2.0 },
    { constraintKey: 'SC-5', constraintName: 'Prefer Consistent Time Slots', weight: 0.5 },
    { constraintKey: 'SC-6', constraintName: 'Minimize Room Changes', weight: 1.0 },
    { constraintKey: 'SC-7', constraintName: 'Avoid Excessive Consecutive', weight: 1.2 },
    { constraintKey: 'SC-8', constraintName: 'Balance Faculty Workload', weight: 1.5 },
  ];
  for (const w of weights) {
    await prisma.softConstraintWeight.create({ data: w });
  }

  // ── 13. Seed User Accounts ──
  console.log('👥 Creating user accounts...');
  const hash = (pw: string) => bcrypt.hashSync(pw, 10);

  // Delete existing users to avoid conflicts
  await prisma.user.deleteMany();

  await prisma.user.create({ data: { email: 'admin@university.edu', username: 'admin', passwordHash: hash('Admin@123'), name: 'System Admin', role: 'admin', isActive: true } });
  await prisma.user.create({ data: { email: 'faculty1@university.edu', username: 'faculty1', passwordHash: hash('Faculty@123'), name: 'Demo Faculty', role: 'faculty', isActive: true } });
  await prisma.user.create({ data: { email: 'student@university.edu', username: 'student', passwordHash: hash('Student@123'), name: 'Demo Student', role: 'student', isActive: true } });

  // ── Summary ──
  console.log('\n✅ Database seeded successfully!');
  console.log('─'.repeat(40));
  console.log(`   Departments:      ${deptNames.length}`);
  console.log(`   Categories:       ${categorySet.size}`);
  console.log(`   Courses:          ${courseMap.size}`);
  console.log(`   Batches:          ${batchSet.size}`);
  console.log(`   Faculty:          ${facultySet.size}`);
  console.log(`   Classrooms:       ${roomSet.size}`);
  console.log(`   Time Slots:       ${slotCount}`);
  console.log(`   Faculty-Course:   ${fcCount}`);
  console.log(`   Batch-Course:     ${bcCount}`);
  console.log(`   Users:            3`);
  console.log('─'.repeat(40));
  console.log('Demo logins: admin@university.edu / Admin@123');
  console.log('             faculty1@university.edu / Faculty@123');
  console.log('             student@university.edu / Student@123');
}

main()
  .catch(e => { console.error('❌ Seed error:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
