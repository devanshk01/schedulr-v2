'use client';
import { useEffect, useState } from 'react';

interface BatchItem { id: string; program: string; branch: string; semester: number; section: string | null }
interface FacultyItem { id: string; facultyCode: string; facultyName: string }
interface ClassroomItem { id: string; classroomName: string }
interface TimetableEntry {
  id: string; sessionType: string; isFixed: boolean;
  course: { courseCode: string; courseName: string };
  faculty: { facultyCode: string; facultyName: string };
  classroom: { classroomName: string };
  slot: { slotName: string; dayOfWeek: string; startTime: string; endTime: string };
  batch: { program: string; branch: string; semester: number; section: string | null };
}
interface TimetableInfo { id: string; name: string; academicTerm: string; status: string; qualityScore: number | null }

/** Merged entry: same course + same time slot → combined batches */
interface MergedEntry {
  courseCode: string;
  courseName: string;
  facultyCode: string;
  classroomName: string;
  sessionType: string;
  batches: string[];
  ids: string[];
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const VIEWS = [
  { value: 'complete', label: '📋 Complete' },
  { value: 'batch', label: '🎓 Batch-wise' },
  { value: 'faculty', label: '👨‍🏫 Faculty-wise' },
  { value: 'room', label: '🏫 Room-wise' },
];

// 8 distinct color palettes for Course Slots + fallback
const SLOT_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  '1': { bg: 'bg-blue-50',    border: 'border-blue-200',    text: 'text-blue-800' },
  '2': { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-800' },
  '3': { bg: 'bg-amber-50',   border: 'border-amber-200',   text: 'text-amber-800' },
  '4': { bg: 'bg-rose-50',    border: 'border-rose-200',    text: 'text-rose-800' },
  '5': { bg: 'bg-violet-50',  border: 'border-violet-200',  text: 'text-violet-800' },
  '6': { bg: 'bg-cyan-50',    border: 'border-cyan-200',    text: 'text-cyan-800' },
  '7': { bg: 'bg-orange-50',  border: 'border-orange-200',  text: 'text-orange-800' },
  '8': { bg: 'bg-pink-50',    border: 'border-pink-200',    text: 'text-pink-800' },
};
const FALLBACK_COLORS = [
  { bg: 'bg-indigo-50',  border: 'border-indigo-200',  text: 'text-indigo-800' },
  { bg: 'bg-teal-50',    border: 'border-teal-200',    text: 'text-teal-800' },
  { bg: 'bg-lime-50',    border: 'border-lime-200',    text: 'text-lime-800' },
  { bg: 'bg-fuchsia-50', border: 'border-fuchsia-200', text: 'text-fuchsia-800' },
  { bg: 'bg-sky-50',     border: 'border-sky-200',     text: 'text-sky-800' },
  { bg: 'bg-yellow-50',  border: 'border-yellow-200',  text: 'text-yellow-800' },
];

export default function TimetableViewPage() {
  const [view, setView] = useState('complete');
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [timetable, setTimetable] = useState<TimetableInfo | null>(null);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [facultyList, setFacultyList] = useState<FacultyItem[]>([]);
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [selectedBatch, setSelectedBatch] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');
  const [loading, setLoading] = useState(false);
  const [courseSlotMap, setCourseSlotMap] = useState<Record<string, number>>({});

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({ view });
    if (view === 'batch' && selectedBatch) params.set('batchId', selectedBatch);
    if (view === 'faculty' && selectedFaculty) params.set('facultyId', selectedFaculty);
    if (view === 'room' && selectedRoom) params.set('classroomId', selectedRoom);
    try {
      const res = await fetch(`/api/timetable/views?${params}`);
      const d = await res.json();
      if (res.ok && d.data) {
        setEntries(d.data.entries || []);
        setTimetable(d.data.timetable || null);
        if (d.data.filters) {
          setBatches(d.data.filters.batches || []);
          setFacultyList(d.data.filters.faculty || []);
          setClassrooms(d.data.filters.classrooms || []);
        }
      }
      // Load course slot mapping for colors
      const slotRes = await fetch('/api/admin/course-slots');
      const slotData = await slotRes.json();
      if (slotRes.ok && slotData.data?.config?.assignments) {
        const map: Record<string, number> = {};
        for (const a of slotData.data.config.assignments) {
          map[a.course.courseCode] = a.slotNumber;
        }
        setCourseSlotMap(map);
      }
    } catch { /* */ }
    setLoading(false);
  };
  useEffect(() => { load(); }, [view, selectedBatch, selectedFaculty, selectedRoom]);

  // Build grid: extract unique time slots
  const timeSlots = [...new Map(entries.map(e => [
    `${e.slot.startTime}-${e.slot.endTime}`,
    { start: e.slot.startTime, end: e.slot.endTime, name: e.slot.slotName }
  ])).values()].sort((a, b) => a.start.localeCompare(b.start));

  // Build cell lookup: day+time → entries
  const cellMap = new Map<string, TimetableEntry[]>();
  for (const e of entries) {
    const key = `${e.slot.dayOfWeek}::${e.slot.startTime}`;
    if (!cellMap.has(key)) cellMap.set(key, []);
    cellMap.get(key)!.push(e);
  }

  const batchLabel = (b: BatchItem | TimetableEntry['batch']) => `${b.program} ${b.branch} S${b.semester}${b.section ? '-' + b.section : ''}`;

  /** Merge entries: same courseCode + facultyCode in same cell → one card with combined batches */
  function mergeEntries(cellEntries: TimetableEntry[]): MergedEntry[] {
    const groups = new Map<string, MergedEntry>();
    for (const e of cellEntries) {
      const key = `${e.course.courseCode}::${e.faculty.facultyCode}`;
      if (!groups.has(key)) {
        groups.set(key, {
          courseCode: e.course.courseCode,
          courseName: e.course.courseName,
          facultyCode: e.faculty.facultyCode,
          classroomName: e.classroom.classroomName,
          sessionType: e.sessionType,
          batches: [],
          ids: [],
        });
      }
      const g = groups.get(key)!;
      const bl = batchLabel(e.batch);
      if (!g.batches.includes(bl)) g.batches.push(bl);
      g.ids.push(e.id);
    }
    return [...groups.values()];
  }

  /** Get color for a course based on its Course Slot number */
  function getCourseColor(courseCode: string): { bg: string; border: string; text: string } {
    const slotNum = courseSlotMap[courseCode];
    if (slotNum && SLOT_COLORS[String(slotNum)]) {
      return SLOT_COLORS[String(slotNum)];
    }
    // Fallback: hash the course code to get a consistent color
    let hash = 0;
    for (let i = 0; i < courseCode.length; i++) hash = ((hash << 5) - hash + courseCode.charCodeAt(i)) | 0;
    return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
  }

  const exportUrl = () => {
    const params = new URLSearchParams({ view });
    if (view === 'batch' && selectedBatch) params.set('batchId', selectedBatch);
    if (view === 'faculty' && selectedFaculty) params.set('facultyId', selectedFaculty);
    if (view === 'room' && selectedRoom) params.set('classroomId', selectedRoom);
    return `/api/timetable/export?${params}`;
  };

  const activeDays = DAYS.filter(d => entries.some(e => e.slot.dayOfWeek === d));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-2xl font-bold">Timetable</h1>
          {timetable && <p className="text-sm text-slate-500">{timetable.name} — {timetable.academicTerm} {timetable.qualityScore !== null && <span className="text-indigo-600">• Quality: {timetable.qualityScore}/100</span>}</p>}
        </div>
        {timetable && (
          <a href={exportUrl()} download className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 flex items-center gap-1">
            📥 Export Excel
          </a>
        )}
      </div>

      {/* View selector */}
      <div className="flex flex-wrap gap-2 mb-4">
        {VIEWS.map(v => (
          <button key={v.value} onClick={() => setView(v.value)}
            className={`px-3 py-1.5 rounded-lg text-sm transition ${view === v.value ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
            {v.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-4">
        {view === 'batch' && (
          <select value={selectedBatch} onChange={e => setSelectedBatch(e.target.value)} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
            <option value="">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{batchLabel(b)}</option>)}
          </select>
        )}
        {view === 'faculty' && (
          <select value={selectedFaculty} onChange={e => setSelectedFaculty(e.target.value)} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
            <option value="">All Faculty</option>
            {facultyList.map(f => <option key={f.id} value={f.id}>{f.facultyCode} - {f.facultyName}</option>)}
          </select>
        )}
        {view === 'room' && (
          <select value={selectedRoom} onChange={e => setSelectedRoom(e.target.value)} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
            <option value="">All Rooms</option>
            {classrooms.map(c => <option key={c.id} value={c.id}>{c.classroomName}</option>)}
          </select>
        )}
      </div>

      {!timetable && !loading && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center text-amber-700">
          <p className="font-medium">No published timetable available</p>
          <p className="text-sm mt-1">An admin needs to generate and publish a timetable first.</p>
        </div>
      )}

      {loading && <div className="text-center py-8 text-slate-400">Loading...</div>}

      {/* Timetable Grid */}
      {timetable && !loading && (
        <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100">
                <th className="border px-2 py-2 text-left font-semibold text-slate-700 sticky left-0 bg-slate-100 z-10 min-w-[80px]">Time</th>
                {activeDays.map(day => (
                  <th key={day} className="border px-2 py-2 text-center font-semibold text-slate-700 min-w-[140px]">{day}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {timeSlots.map(ts => (
                <tr key={`${ts.start}-${ts.end}`}>
                  <td className="border px-2 py-2 font-mono text-slate-600 sticky left-0 bg-white z-10 whitespace-nowrap">
                    <div className="font-semibold">{ts.name}</div>
                    <div className="text-[10px] text-slate-400">{ts.start}–{ts.end}</div>
                  </td>
                  {activeDays.map(day => {
                    const cellEntries = cellMap.get(`${day}::${ts.start}`) || [];
                    const merged = mergeEntries(cellEntries);
                    return (
                      <td key={day} className="border px-1 py-1 align-top">
                        {merged.map((m, idx) => {
                          const color = getCourseColor(m.courseCode);
                          return (
                            <div key={idx} className={`rounded p-1.5 mb-1 last:mb-0 border ${color.bg} ${color.border} ${color.text}`}>
                              <div className="font-semibold">{m.courseCode}</div>
                              <div className="truncate" title={m.courseName}>{m.courseName}</div>
                              <div className="text-[10px] opacity-75 mt-0.5">
                                {m.facultyCode} • {m.classroomName}
                                {view === 'complete' && m.batches.length > 0 && (
                                  <span> • {m.batches.join(', ')}</span>
                                )}
                              </div>
                              {m.sessionType !== 'lecture' && <span className="text-[9px] bg-white/60 rounded px-1 capitalize">{m.sessionType}</span>}
                            </div>
                          );
                        })}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {timeSlots.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No entries to display for this filter.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Legend */}
      {timetable && entries.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
          <span className="font-medium text-slate-600 mr-1">Course Slots:</span>
          {Object.entries(SLOT_COLORS).map(([num, c]) => (
            <span key={num} className="flex items-center gap-1">
              <span className={`w-3 h-3 rounded ${c.bg} border ${c.border} inline-block`}></span> Slot-{num}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
