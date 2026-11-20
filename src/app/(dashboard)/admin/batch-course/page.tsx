'use client';
import { useEffect, useState } from 'react';

interface BatchItem { id: string; program: string; branch: string; semester: number; section: string | null; strength: number }
interface CourseItem { id: string; courseCode: string; courseName: string }
interface CategoryItem { id: string; categoryName: string }
interface Assignment { id: string; batch: BatchItem; course: CourseItem; category: CategoryItem | null; studentsEnrolled: number }

export default function BatchCourseAssignmentPage() {
  const [items, setItems] = useState<Assignment[]>([]);
  const [batches, setBatches] = useState<BatchItem[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [form, setForm] = useState({ batchId: '', courseId: '', categoryId: '', studentsEnrolled: '' });
  const [msg, setMsg] = useState('');

  const load = () => { fetch('/api/admin/batch-course').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(() => {
    load();
    fetch('/api/admin/batches').then(r => r.json()).then(d => setBatches(d.data || []));
    fetch('/api/admin/courses').then(r => r.json()).then(d => setCourses(d.data || []));
    fetch('/api/admin/categories').then(r => r.json()).then(d => setCategories(d.data || []));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/batch-course', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ batchId: '', courseId: '', categoryId: '', studentsEnrolled: '' }); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const remove = async (id: string) => {
    if (!confirm('Remove this assignment?')) return;
    const res = await fetch('/api/admin/batch-course', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
    if (res.ok) { load(); setMsg('Removed'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const batchLabel = (b: BatchItem) => `${b.program} ${b.branch} Sem-${b.semester}${b.section ? ' ' + b.section : ''}`;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Batch-Course Assignment</h1>
      <p className="text-slate-500 text-sm mb-4">Assign courses to batches with optional category and student enrollment count.</p>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <select value={form.batchId} onChange={e => setForm(f => ({ ...f, batchId: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
          <option value="">Select Batch...</option>
          {batches.map(b => <option key={b.id} value={b.id}>{batchLabel(b)} ({b.strength})</option>)}
        </select>
        <select value={form.courseId} onChange={e => setForm(f => ({ ...f, courseId: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
          <option value="">Select Course...</option>
          {courses.map(c => <option key={c.id} value={c.id}>{c.courseCode} - {c.courseName}</option>)}
        </select>
        <select value={form.categoryId} onChange={e => setForm(f => ({ ...f, categoryId: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
          <option value="">Category (optional)</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.categoryName}</option>)}
        </select>
        <input type="number" placeholder="Students Enrolled" value={form.studentsEnrolled} onChange={e => setForm(f => ({ ...f, studentsEnrolled: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-40 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Batch</th>
            <th className="text-left px-4 py-3 font-medium">Course Code</th>
            <th className="text-left px-4 py-3 font-medium">Course Name</th>
            <th className="text-left px-4 py-3 font-medium">Category</th>
            <th className="text-left px-4 py-3 font-medium">Enrolled</th>
            <th className="text-right px-4 py-3 font-medium w-20">Actions</th>
          </tr></thead>
          <tbody>{items.map(a => (
            <tr key={a.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3">{batchLabel(a.batch)}</td>
              <td className="px-4 py-3 font-mono">{a.course.courseCode}</td>
              <td className="px-4 py-3">{a.course.courseName}</td>
              <td className="px-4 py-3">{a.category?.categoryName || '—'}</td>
              <td className="px-4 py-3">{a.studentsEnrolled || a.batch.strength}</td>
              <td className="px-4 py-3 text-right"><button onClick={() => remove(a.id)} className="text-red-600 hover:underline text-xs">Remove</button></td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No assignments yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
