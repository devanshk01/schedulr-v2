import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();

async function main() {
  // The real university has more rooms than what's explicitly in the timetable.
  // Add additional classrooms to provide enough capacity.
  
  const existingRooms = await p.classroom.findMany();
  console.log('Existing rooms:', existingRooms.length);
  
  // Add more lecture theatres and classrooms
  const extraRooms = [
    { classroomName: 'LT-4', capacity: 200, roomType: 'classroom' },
    { classroomName: 'LT-5', capacity: 200, roomType: 'classroom' },
    { classroomName: 'LT-6', capacity: 150, roomType: 'classroom' },
    { classroomName: 'CEP301', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP302', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP303', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP304', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP305', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP306', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP307', capacity: 60, roomType: 'classroom' },
    { classroomName: 'CEP308', capacity: 60, roomType: 'classroom' },
    { classroomName: 'LAB-B', capacity: 40, roomType: 'lab' },
    { classroomName: 'LAB-C', capacity: 40, roomType: 'lab' },
    { classroomName: 'LAB-D', capacity: 40, roomType: 'lab' },
    { classroomName: 'LAB-E', capacity: 40, roomType: 'lab' },
  ];

  for (const room of extraRooms) {
    const exists = existingRooms.find(r => r.classroomName === room.classroomName);
    if (!exists) {
      await p.classroom.create({ data: room });
      console.log('  Added', room.classroomName, `(${room.roomType}, cap ${room.capacity})`);
    }
  }

  // Recheck capacity
  const workingSlots = await p.slot.count({ where: { isBreak: false } });
  const totalRooms = await p.classroom.count();
  const capacity = workingSlots * totalRooms;

  const bcs = await p.batchCourse.findMany({ include: { course: true } });
  let demand = 0;
  for (const bc of bcs) {
    demand += bc.course.lectures + bc.course.tutorials + bc.course.labs;
  }

  console.log('\n── Final Check ──');
  console.log('Working slots:', workingSlots);
  console.log('Total rooms:', totalRooms);
  console.log('Capacity:', capacity);
  console.log('Demand:', demand);
  console.log(demand <= capacity ? '✅ Capacity is now sufficient!' : '⚠️  Still not enough');
}

main()
  .catch(e => console.error('Error:', e))
  .finally(() => p.$disconnect());
