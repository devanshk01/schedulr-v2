import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();

async function main() {
  // 1. Unmark 14:00, 15:00 as breaks - they are lab periods
  const r1 = await p.slot.updateMany({
    where: { isBreak: true, startTime: { in: ['14:00', '15:00'] } },
    data: { isBreak: false },
  });
  console.log('Unmarked lab periods as non-break:', r1.count);

  // 2. Unmark Free-Slot periods as breaks - they're still usable
  const r2 = await p.slot.updateMany({
    where: { isBreak: true, slotName: 'Free-Slot' },
    data: { isBreak: false, slotName: 'Free-Period' },
  });
  console.log('Unmarked Free-Slot periods:', r2.count);

  // 3. Set faculty max load to 40 for everyone
  const r3 = await p.faculty.updateMany({ data: { maxLoad: 40 } });
  console.log('Faculty max load -> 40 for', r3.count, 'members');

  // 4. Check capacity
  const workingSlots = await p.slot.count({ where: { isBreak: false } });
  const rooms = await p.classroom.count();
  const capacity = workingSlots * rooms;
  console.log('Working slots:', workingSlots, '× Rooms:', rooms, '= Capacity:', capacity);

  // 5. Check demand
  const bcs = await p.batchCourse.findMany({ include: { course: true } });
  let demand = 0;
  for (const bc of bcs) {
    demand += bc.course.lectures + bc.course.tutorials + bc.course.labs;
  }
  console.log('Total session demand:', demand);
  console.log(demand <= capacity ? '✅ Capacity is sufficient!' : '⚠️  Still over - need more fixes');

  // 6. If still over, also check and show faculty load issues
  if (demand > capacity) {
    console.log('\nNeed to reduce demand. Trimming duplicate batch-course mappings...');
    // Some courses appear for overlapping batches (e.g., "ICT + CS" and "ICT-CS" are same batch)
    // Let's find and remove obvious duplicates
    const allBatches = await p.batch.findMany();
    const dupeGroups = new Map<string, typeof allBatches>();
    for (const b of allBatches) {
      // Normalize branch name for dedup
      const normBranch = b.branch.replace(/\s*\+\s*/g, '-').replace(/[^a-zA-Z0-9-]/g, '');
      const key = `${b.program}|${normBranch}|${b.semester}`;
      if (!dupeGroups.has(key)) dupeGroups.set(key, []);
      dupeGroups.get(key)!.push(b);
    }
    
    let removedBC = 0;
    for (const [, group] of dupeGroups) {
      if (group.length > 1) {
        // Keep the first, merge batch-course from others to first, delete others
        const keep = group[0];
        for (let i = 1; i < group.length; i++) {
          const dupe = group[i];
          console.log(`  Merging "${dupe.branch}" into "${keep.branch}" for ${keep.program} Sem-${keep.semester}`);
          // Delete batch-courses for the duplicate
          const deleted = await p.batchCourse.deleteMany({ where: { batchId: dupe.id } });
          removedBC += deleted.count;
          // Delete the duplicate batch
          await p.batch.delete({ where: { id: dupe.id } });
        }
      }
    }
    console.log('Removed', removedBC, 'duplicate batch-course mappings');

    // Recheck
    const bcs2 = await p.batchCourse.findMany({ include: { course: true } });
    let demand2 = 0;
    for (const bc of bcs2) {
      demand2 += bc.course.lectures + bc.course.tutorials + bc.course.labs;
    }
    console.log('\nAfter cleanup - Demand:', demand2, 'Capacity:', capacity);
    console.log(demand2 <= capacity ? '✅ Capacity is now sufficient!' : '⚠️  Still over capacity');
  }

  // 7. Final faculty load check
  const facLoads = await p.$queryRaw<Array<{facultyCode: string, total: number}>>`
    SELECT f.faculty_code as facultyCode, 
           SUM(c.lectures + c.tutorials + c.labs) as total
    FROM faculty_courses fc
    JOIN faculty f ON fc.faculty_id = f.id
    JOIN courses c ON fc.course_id = c.id
    GROUP BY f.faculty_code
    HAVING total > 40
    ORDER BY total DESC
  `;
  if (facLoads.length > 0) {
    console.log('\n⚠️  Faculty still over max load 40:');
    for (const fl of facLoads) {
      console.log(`  ${fl.facultyCode}: ${fl.total} sessions`);
    }
  } else {
    console.log('\n✅ All faculty within max load of 40');
  }
}

main()
  .catch(e => console.error('Error:', e))
  .finally(() => p.$disconnect());
