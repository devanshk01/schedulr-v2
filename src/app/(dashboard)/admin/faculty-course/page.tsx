'use client';
import { useEffect, useState } from 'react';

interface FacultyItem { id: string; facultyCode: string; facultyName: string }
interface CourseItem { id: string; courseCode: string; courseName: string }
interface Mapping { id: string; faculty: FacultyItem; course: CourseItem }

export default function FacultyCourseMappingPage() {
  const [mappings, setMappings] = useState<Mapping[]>([]);
  const [facultyList, setFacultyList] = useState<FacultyItem[]>([]);
  const [courseList, setCourseList] = useState<CourseItem[]>([]);
  const [facultyId, setFacultyId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => { fetch('/api/admin/faculty-course').then(r => r.json()).then(d => setMappings(d.data || [])); };
  useEffect(() => {
    load();
    fetch('/api/admin/faculty').then(r => r.json()).then(d => setFacultyList(d.data || []));
    fetch('/api/admin/courses').then(r => r.json()).then(d => setCourseList(d.data || []));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/faculty-course', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ facultyId, courseId }) });
    const d = await res.json();
    if (res.ok) { setFacultyId(''); setCourseId(''); load(); setMsg('Mapping created'); } else setMsg(d.error);
  };

  const remove = async (id: string) => {
    if (!confirm('Remove this mapping?')) return;
    const res = await fetch('/api/admin/faculty-course', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    if (res.ok) { load(); setMsg('Removed'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Faculty-Course Mapping</h1>
      <p className="text-slate-500 text-sm mb-4">Assign which faculty members are eligible to teach each course.</p>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <select value={facultyId} onChange={e => setFacultyId(e.target.value)} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
          <option value="">Select Faculty...</option>
          {facultyList.map(f => <option key={f.id} value={f.id}>{f.facultyCode} - {f.facultyName}</option>)}
        </select>
        <select value={courseId} onChange={e => setCourseId(e.target.value)} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
          <option value="">Select Course...</option>
          {courseList.map(c => <option key={c.id} value={c.id}>{c.courseCode} - {c.courseName}</option>)}
        </select>
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add Mapping</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Faculty Code</th>
            <th className="text-left px-4 py-3 font-medium">Faculty Name</th>
            <th className="text-left px-4 py-3 font-medium">Course Code</th>
            <th className="text-left px-4 py-3 font-medium">Course Name</th>
            <th className="text-right px-4 py-3 font-medium w-20">Actions</th>
          </tr></thead>
          <tbody>{mappings.map(m => (
            <tr key={m.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono">{m.faculty.facultyCode}</td>
              <td className="px-4 py-3">{m.faculty.facultyName}</td>
              <td className="px-4 py-3 font-mono">{m.course.courseCode}</td>
              <td className="px-4 py-3">{m.course.courseName}</td>
              <td className="px-4 py-3 text-right"><button onClick={() => remove(m.id)} className="text-red-600 hover:underline text-xs">Remove</button></td>
            </tr>
          ))}{mappings.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">No mappings yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
