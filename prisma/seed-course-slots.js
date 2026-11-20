// Script to seed Course Slot assignments from the reference Excel file
const ExcelJS = require('exceljs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const filePath = 'C:/Users/ASUS/.gemini/antigravity/brain/af044b4b-66ff-4d2a-9355-f9a2170c5c02/.user_uploaded/media_1795127710181_69898b96.xlsx';
  
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  
  const sheet = workbook.worksheets[0];
  console.log('Sheet name:', sheet.name);
  
  // Print header rows to understand structure
  const row1 = [];
  const row2 = [];
  sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    row1[colNumber] = cell.value;
  });
  sheet.getRow(2).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    row2[colNumber] = cell.value;
  });
  
  console.log('Row 1 (headers):', JSON.stringify(row1.slice(1, 60)));
  console.log('Row 2 (sub-headers):', JSON.stringify(row2.slice(1, 60)));
  
  // The structure has: Batch, Batch(detail), then groups of 6 columns per slot
  // Each 6-col group: CourseCode, CourseName, LTPC, Category, FacultyCode, Room
  // Slots are: Slot-1, Slot-2, ..., Slot-8, Slot-Free
  
  // Collect all course-slot mappings
  const courseSlotMap = new Map(); // courseCode → slotNumber
  
  const totalRows = sheet.rowCount;
  console.log('Total rows:', totalRows);
  
  // Find where each slot group starts by looking at row 1
  const slotColumns = [];
  for (let col = 1; col <= 60; col++) {
    const val = row1[col];
    if (val && typeof val === 'string' && val.match(/Slot[-\s]?\d+/i)) {
      const match = val.match(/(\d+)/);
      if (match) {
        slotColumns.push({ slotNumber: parseInt(match[1]), startCol: col });
        console.log(`Found Slot-${match[1]} at column ${col}`);
      }
    }
    if (val && typeof val === 'string' && val.match(/free/i)) {
      console.log(`Found Free Slot at column ${col} (skipping)`);
    }
  }
  
  // Parse data rows (starting from row 3)
  for (let rowIdx = 3; rowIdx <= totalRows; rowIdx++) {
    const row = sheet.getRow(rowIdx);
    for (const { slotNumber, startCol } of slotColumns) {
      // CourseCode is the first column of the slot group
      const courseCode = row.getCell(startCol).value;
      if (courseCode && typeof courseCode === 'string' && courseCode.trim()) {
        const code = courseCode.trim();
        if (!courseSlotMap.has(code)) {
          courseSlotMap.set(code, slotNumber);
        }
      }
    }
  }
  
  console.log('\n=== Course-Slot Mappings Found ===');
  console.log('Total unique courses:', courseSlotMap.size);
  for (const [code, slot] of courseSlotMap) {
    console.log(`  ${code} → Slot-${slot}`);
  }
  
  // Now seed into database
  // First, get or create active config
  let config = await prisma.courseSlotConfig.findFirst({ where: { isActive: true } });
  if (config) {
    // Delete existing assignments
    await prisma.courseSlotAssignment.deleteMany({ where: { configId: config.id } });
    console.log('\nCleared existing assignments from config:', config.name);
  } else {
    config = await prisma.courseSlotConfig.create({
      data: { totalSlots: 8, name: 'Autumn Sem 26-27', isActive: true }
    });
    console.log('\nCreated new config:', config.name);
  }
  
  // Match course codes to DB and create assignments
  let created = 0, notFound = 0;
  const allCourses = await prisma.course.findMany();
  const courseMap = new Map(allCourses.map(c => [c.courseCode, c.id]));
  
  for (const [code, slotNumber] of courseSlotMap) {
    const courseId = courseMap.get(code);
    if (!courseId) {
      console.log(`  ⚠ Course not found in DB: ${code}`);
      notFound++;
      continue;
    }
    await prisma.courseSlotAssignment.create({
      data: { configId: config.id, courseId, slotNumber }
    });
    created++;
  }
  
  console.log(`\n✅ Done! Created ${created} slot assignments, ${notFound} courses not found in DB`);
  
  // Print summary per slot
  const assignments = await prisma.courseSlotAssignment.findMany({
    where: { configId: config.id },
    include: { course: true },
    orderBy: { slotNumber: 'asc' },
  });
  
  const bySlot = {};
  for (const a of assignments) {
    if (!bySlot[a.slotNumber]) bySlot[a.slotNumber] = [];
    bySlot[a.slotNumber].push(a.course.courseCode);
  }
  
  console.log('\n=== Slot Summary ===');
  for (const [slot, courses] of Object.entries(bySlot)) {
    console.log(`Slot-${slot}: ${courses.join(', ')} (${courses.length} courses)`);
  }
  
  await prisma.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
