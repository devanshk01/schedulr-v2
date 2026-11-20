import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const adminHash = await hash('Admin@123', 12);
  const facultyHash = await hash('Faculty@123', 12);
  const studentHash = await hash('Student@123', 12);

  await prisma.user.upsert({
    where: { email: 'admin@university.edu' },
    update: {},
    create: { email: 'admin@university.edu', username: 'admin', passwordHash: adminHash, name: 'System Admin', role: 'admin' },
  });
  await prisma.user.upsert({
    where: { email: 'faculty1@university.edu' },
    update: {},
    create: { email: 'faculty1@university.edu', username: 'faculty1', passwordHash: facultyHash, name: 'Prof. Smith', role: 'faculty' },
  });
  await prisma.user.upsert({
    where: { email: 'faculty2@university.edu' },
    update: {},
    create: { email: 'faculty2@university.edu', username: 'faculty2', passwordHash: facultyHash, name: 'Prof. Archer', role: 'faculty' },
  });
  await prisma.user.upsert({
    where: { email: 'student@university.edu' },
    update: {},
    create: { email: 'student@university.edu', username: 'student1', passwordHash: studentHash, name: 'Demo Student', role: 'student' },
  });
  console.log('✅ Users seeded');

  for (const name of ['Core', 'Elective', 'Lab', 'Open Elective']) {
    await prisma.category.upsert({ where: { categoryName: name }, update: {}, create: { categoryName: name } });
  }

  const facultyData = [
    { facultyCode: 'SM1', facultyName: 'Prof. Smith', facultyEmail: 'faculty1@university.edu', maxLoad: 20 },
    { facultyCode: 'AR2', facultyName: 'Prof. Archer', facultyEmail: 'faculty2@university.edu', maxLoad: 18 },
    { facultyCode: 'PD', facultyName: 'Prof. Pradhan', maxLoad: 20 },
    { facultyCode: 'RB', facultyName: 'Prof. Rathod', maxLoad: 18 },
    { facultyCode: 'SP', facultyName: 'Prof. Sharma', maxLoad: 20 },
    { facultyCode: 'AV', facultyName: 'Prof. Agarwal', maxLoad: 18 },
  ];
  for (const f of facultyData) {
    await prisma.faculty.upsert({ where: { facultyCode: f.facultyCode }, update: {}, create: f });
  }

  const rooms = [
    { classroomName: 'LT-1', capacity: 120, roomType: 'classroom' },
    { classroomName: 'LT-2', capacity: 120, roomType: 'classroom' },
    { classroomName: 'CEP202', capacity: 60, roomType: 'lab' },
    { classroomName: 'AB3-301', capacity: 80, roomType: 'classroom' },
  ];
  for (const r of rooms) {
    await prisma.classroom.upsert({ where: { classroomName: r.classroomName }, update: {}, create: r });
  }

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const times = [
    { slotName: 'Slot-1', start: '08:00', end: '08:50' },
    { slotName: 'Slot-2', start: '09:00', end: '09:50' },
    { slotName: 'Slot-3', start: '10:00', end: '10:50' },
    { slotName: 'Slot-4', start: '11:00', end: '11:50' },
    { slotName: 'Slot-5', start: '12:00', end: '12:50' },
    { slotName: 'Slot-6', start: '14:00', end: '14:50' },
    { slotName: 'Slot-7', start: '15:00', end: '15:50' },
  ];
  for (const day of days) {
    for (const t of times) {
      await prisma.slot.upsert({
        where: { dayOfWeek_startTime_endTime: { dayOfWeek: day, startTime: t.start, endTime: t.end } },
        update: {},
        create: { slotName: t.slotName, dayOfWeek: day, startTime: t.start, endTime: t.end },
      });
    }
  }

  const batchData = [
    { program: 'BTech', branch: 'ICT', semester: 2, section: 'A', strength: 60 },
    { program: 'BTech', branch: 'ICT', semester: 2, section: 'B', strength: 60 },
    { program: 'BTech', branch: 'CS', semester: 2, section: null as string | null, strength: 120 },
    { program: 'BTech', branch: 'MnC', semester: 2, section: null as string | null, strength: 60 },
    { program: 'BTech', branch: 'EVD', semester: 2, section: null as string | null, strength: 40 },
  ];
  for (const b of batchData) {
    const sec = b.section ?? '';
    const existing = await prisma.batch.findFirst({ where: { program: b.program, branch: b.branch, semester: b.semester, section: b.section } });
    if (!existing) await prisma.batch.create({ data: b });
  }

  const courses = [
    { courseCode: 'IT205', courseName: 'Data Structures', lectures: 3, tutorials: 0, labs: 0, credits: 3 },
    { courseCode: 'IT206', courseName: 'Data Structure Lab using OOP', lectures: 1, tutorials: 0, labs: 2, credits: 2 },
    { courseCode: 'HM106', courseName: 'Approaches to Indian Society', lectures: 3, tutorials: 0, labs: 0, credits: 3 },
    { courseCode: 'MC122', courseName: 'Object Oriented Programming', lectures: 2, tutorials: 0, labs: 2, credits: 3 },
  ];
  for (const c of courses) {
    await prisma.course.upsert({ where: { courseCode: c.courseCode }, update: {}, create: c });
  }

  const scWeights = [
    { constraintKey: 'SC-1', constraintName: 'Same category courses in same slots', weight: 1.0 },
    { constraintKey: 'SC-2', constraintName: 'Minimize faculty idle gaps', weight: 1.5 },
    { constraintKey: 'SC-3', constraintName: 'Avoid first/last slot', weight: 0.8 },
    { constraintKey: 'SC-4', constraintName: 'Distribute sessions across days', weight: 2.0 },
    { constraintKey: 'SC-5', constraintName: 'Prefer consistent time slots', weight: 0.5 },
    { constraintKey: 'SC-6', constraintName: 'Minimize room changes', weight: 1.0 },
    { constraintKey: 'SC-7', constraintName: 'Avoid excessive consecutive periods', weight: 1.2 },
    { constraintKey: 'SC-8', constraintName: 'Balance faculty workload', weight: 1.5 },
  ];
  for (const w of scWeights) {
    await prisma.softConstraintWeight.upsert({ where: { constraintKey: w.constraintKey }, update: {}, create: w });
  }

  console.log('🎉 Seeding complete!');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
