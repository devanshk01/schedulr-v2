import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { errorResponse } from '@/lib/api-response';
import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user) return errorResponse('Unauthorized', 401);

  const sp = req.nextUrl.searchParams;
  const view = sp.get('view') || 'complete';
  const batchId = sp.get('batchId');
  const facultyId = sp.get('facultyId');
  const classroomId = sp.get('classroomId');

  const published = await prisma.timetable.findFirst({ where: { status: 'published' } });
  if (!published) return errorResponse('No published timetable available', 404);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { timetableId: published.id };
  if (view === 'batch' && batchId) where.batchId = batchId;
  if (view === 'faculty' && facultyId) where.facultyId = facultyId;
  if (view === 'room' && classroomId) where.classroomId = classroomId;

  const entries = await prisma.timetableEntry.findMany({
    where,
    include: { course: true, faculty: true, classroom: true, slot: true, batch: true },
    orderBy: [{ slot: { dayOfWeek: 'asc' } }, { slot: { startTime: 'asc' } }],
  });

  // Get unique time slot ranges
  const slotsAll = await prisma.slot.findMany({ where: { isBreak: false }, orderBy: { startTime: 'asc' } });
  const uniqueSlotTimes = [...new Map(slotsAll.map(s => [`${s.startTime}-${s.endTime}`, { start: s.startTime, end: s.endTime, name: s.slotName }])).values()];
  const activeDays = DAYS.filter(d => entries.some(e => e.slot.dayOfWeek === d));

  // Build workbook
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'University Timetable Generator';
  workbook.created = new Date();

  const viewLabel = view === 'batch' ? 'Batch-wise' : view === 'faculty' ? 'Faculty-wise' : view === 'room' ? 'Room-wise' : 'Complete';
  const sheet = workbook.addWorksheet(`${viewLabel} Timetable`);

  // Title row
  sheet.mergeCells(1, 1, 1, 1 + activeDays.length * uniqueSlotTimes.length);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = `${published.name} — ${published.academicTerm} (${viewLabel} View)`;
  titleCell.font = { bold: true, size: 14 };
  titleCell.alignment = { horizontal: 'center' };

  // Build grouped entries by entity
  type GroupedEntry = { label: string; entries: typeof entries };
  const groups: GroupedEntry[] = [];
  const batchLabel = (b: { program: string; branch: string; semester: number; section: string | null }) =>
    `${b.program} ${b.branch} Sem-${b.semester}${b.section ? ' ' + b.section : ''}`;

  if (view === 'complete' || view === 'batch') {
    const map = new Map<string, typeof entries>();
    for (const e of entries) {
      const label = batchLabel(e.batch);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(e);
    }
    for (const [label, ents] of map) groups.push({ label, entries: ents });
  } else if (view === 'faculty') {
    const map = new Map<string, typeof entries>();
    for (const e of entries) {
      const label = `${e.faculty.facultyCode} - ${e.faculty.facultyName}`;
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(e);
    }
    for (const [label, ents] of map) groups.push({ label, entries: ents });
  } else if (view === 'room') {
    const map = new Map<string, typeof entries>();
    for (const e of entries) {
      if (!map.has(e.classroom.classroomName)) map.set(e.classroom.classroomName, []);
      map.get(e.classroom.classroomName)!.push(e);
    }
    for (const [label, ents] of map) groups.push({ label, entries: ents });
  }

  let currentRow = 3;

  for (const group of groups) {
    // Group label row
    sheet.mergeCells(currentRow, 1, currentRow, 1 + activeDays.length * uniqueSlotTimes.length);
    const groupCell = sheet.getCell(currentRow, 1);
    groupCell.value = group.label;
    groupCell.font = { bold: true, size: 12 };
    groupCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EAF6' } };
    currentRow++;

    // Header row: Day headers spanning time slots
    const headerRow1 = currentRow;
    sheet.getCell(headerRow1, 1).value = '';
    let col = 2;
    for (const day of activeDays) {
      if (uniqueSlotTimes.length > 1) {
        sheet.mergeCells(headerRow1, col, headerRow1, col + uniqueSlotTimes.length - 1);
      }
      const dayCell = sheet.getCell(headerRow1, col);
      dayCell.value = day;
      dayCell.font = { bold: true };
      dayCell.alignment = { horizontal: 'center' };
      dayCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3F51B5' } };
      dayCell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      col += uniqueSlotTimes.length;
    }
    currentRow++;

    // Sub-header: time slot labels
    const headerRow2 = currentRow;
    sheet.getCell(headerRow2, 1).value = 'Time →';
    sheet.getCell(headerRow2, 1).font = { bold: true, size: 9 };
    col = 2;
    for (const day of activeDays) {
      for (const ts of uniqueSlotTimes) {
        const cell = sheet.getCell(headerRow2, col);
        cell.value = `${ts.start}-${ts.end}`;
        cell.font = { size: 9, bold: true };
        cell.alignment = { horizontal: 'center' };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC5CAE9' } };
        cell.border = { bottom: { style: 'thin' }, right: { style: 'thin' } };
        sheet.getColumn(col).width = 20;
        col++;
      }
    }
    currentRow++;

    // Data row for this group
    const dataRow = currentRow;
    sheet.getCell(dataRow, 1).value = group.label;
    sheet.getCell(dataRow, 1).font = { bold: true, size: 10 };
    col = 2;
    for (const day of activeDays) {
      for (const ts of uniqueSlotTimes) {
        const matching = group.entries.filter(e => e.slot.dayOfWeek === day && e.slot.startTime === ts.start);
        if (matching.length > 0) {
          const cellText = matching.map(e => {
            const parts = [e.course.courseCode, e.course.courseName];
            if (view === 'complete' || view === 'batch') {
              parts.push(`${e.faculty.facultyCode} | ${e.classroom.classroomName}`);
            } else if (view === 'faculty') {
              parts.push(`${batchLabel(e.batch)} | ${e.classroom.classroomName}`);
            } else {
              parts.push(`${e.faculty.facultyCode} | ${batchLabel(e.batch)}`);
            }
            if (e.sessionType !== 'lecture') parts.push(`[${e.sessionType.toUpperCase()}]`);
            return parts.join('\n');
          }).join('\n---\n');
          const cell = sheet.getCell(dataRow, col);
          cell.value = cellText;
          cell.alignment = { wrapText: true, vertical: 'top' };
          cell.font = { size: 9 };
          // Color by session type
          const type = matching[0].sessionType;
          if (type === 'lab') cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3E5F5' } };
          else if (type === 'tutorial') cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0F2F1' } };
          else cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8EAF6' } };
        }
        const cell = sheet.getCell(dataRow, col);
        cell.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
        col++;
      }
    }
    sheet.getRow(dataRow).height = 60;
    currentRow += 2; // gap between groups
  }

  // Set first column width
  sheet.getColumn(1).width = 25;

  // Generate buffer
  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `timetable_${view}_${published.name.replace(/\s+/g, '_')}.xlsx`;

  return new NextResponse(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
