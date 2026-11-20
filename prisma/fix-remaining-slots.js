const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
async function main() {
  const config = await p.courseSlotConfig.findFirst({ where: { isActive: true } });
  const slotMap = { 'IE423': 8, 'IT567': 5, 'CS301': 6 };
  for (const [code, slot] of Object.entries(slotMap)) {
    const course = await p.course.findUnique({ where: { courseCode: code } });
    if (!course) { console.log('Not found:', code); continue; }
    try {
      await p.courseSlotAssignment.create({
        data: { configId: config.id, courseId: course.id, slotNumber: slot }
      });
      console.log('Assigned', code, '-> Slot-' + slot);
    } catch(e) { console.log('Skip', code, e.message.substring(0,50)); }
  }
  const total = await p.courseSlotAssignment.count({ where: { configId: config.id } });
  const courses = await p.course.count();
  console.log('Total assigned:', total, '/', courses, 'courses');
  await p.$disconnect();
}
main();
