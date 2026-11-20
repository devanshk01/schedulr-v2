const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function main() {
  const fcs = await p.facultyCourse.findMany({ include: { faculty: true, course: true } });
  const el464fac = fcs.filter(f => f.course.courseCode === 'EL464').map(f => f.faculty.facultyCode);
  const ed322fac = fcs.filter(f => f.course.courseCode === 'ED322').map(f => f.faculty.facultyCode);
  console.log('EL464 faculty:', el464fac);
  console.log('ED322 faculty:', ed322fac);
  console.log('Overlap:', el464fac.filter(f => ed322fac.includes(f)));

  // Move ED322 from Slot-4 to Slot-3 (fix faculty conflict)
  const config = await p.courseSlotConfig.findFirst({ where: { isActive: true } });
  const ed322 = await p.course.findUnique({ where: { courseCode: 'ED322' } });
  if (ed322) {
    await p.courseSlotAssignment.updateMany({
      where: { configId: config.id, courseId: ed322.id },
      data: { slotNumber: 3 }
    });
    console.log('Moved ED322 from Slot-4 to Slot-3');
  }

  // Count unique course-batch pairs per slot (the REAL concurrent room demand)
  const bcs = await p.batchCourse.findMany({ include: { course: true } });
  const assignments = await p.courseSlotAssignment.findMany({ where: { configId: config.id } });
  const courseToSlot = new Map(assignments.map(a => [a.courseId, a.slotNumber]));
  
  const slotDemand = {};
  for (const bc of bcs) {
    const slot = courseToSlot.get(bc.courseId);
    if (!slot) continue;
    if (!slotDemand[slot]) slotDemand[slot] = new Set();
    slotDemand[slot].add(bc.courseId + '::' + bc.batchId);
  }
  
  let maxDemand = 0;
  for (const [s, set] of Object.entries(slotDemand)) {
    console.log('Slot-' + s + ': ' + set.size + ' concurrent sessions (rooms needed)');
    if (set.size > maxDemand) maxDemand = set.size;
  }
  console.log('Max concurrent demand:', maxDemand);
  
  const rooms = await p.classroom.count();
  console.log('Available rooms:', rooms);

  await p.$disconnect();
}
main();
