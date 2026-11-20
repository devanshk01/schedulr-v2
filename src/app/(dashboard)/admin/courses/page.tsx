'use client';
import { useEffect, useState } from 'react';
interface CourseItem { id: string; courseCode: string; courseName: string; lectures: number; tutorials: number; labs: number; credits: number }

export default function CoursesPage() {
  const [items, setItems] = useState<CourseItem[]>([]);
  const [form, setForm] = useState({ courseCode: '', courseName: '', lectures: '0', tutorials: '0', labs: '0', credits: '0' });
  const [msg, setMsg] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ courseName: '', lectures: '0', tutorials: '0', labs: '0', credits: '0' });

  const load = () => { fetch('/api/admin/courses').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/courses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ courseCode: '', courseName: '', lectures: '0', tutorials: '0', labs: '0', credits: '0' }); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const update = async (id: string) => {
    const res = await fetch(`/api/admin/courses/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) });
    if (res.ok) { setEditId(null); load(); setMsg('Updated'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this course?')) return;
    const res = await fetch(`/api/admin/courses/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Courses</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <input placeholder="Course Code" value={form.courseCode} onChange={e => setForm(f => ({ ...f, courseCode: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none w-28" />
        <input placeholder="Course Name" value={form.courseName} onChange={e => setForm(f => ({ ...f, courseName: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none flex-1 min-w-[150px]" />
        <input placeholder="L" type="number" value={form.lectures} onChange={e => setForm(f => ({ ...f, lectures: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-14 focus:ring-2 focus:ring-indigo-500 focus:outline-none" title="Lectures" />
        <input placeholder="T" type="number" value={form.tutorials} onChange={e => setForm(f => ({ ...f, tutorials: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-14 focus:ring-2 focus:ring-indigo-500 focus:outline-none" title="Tutorials" />
        <input placeholder="P" type="number" value={form.labs} onChange={e => setForm(f => ({ ...f, labs: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-14 focus:ring-2 focus:ring-indigo-500 focus:outline-none" title="Practicals/Labs" />
        <input placeholder="C" type="number" value={form.credits} onChange={e => setForm(f => ({ ...f, credits: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-14 focus:ring-2 focus:ring-indigo-500 focus:outline-none" title="Credits" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Code</th>
            <th className="text-left px-4 py-3 font-medium">Name</th>
            <th className="text-center px-2 py-3 font-medium">L</th>
            <th className="text-center px-2 py-3 font-medium">T</th>
            <th className="text-center px-2 py-3 font-medium">P</th>
            <th className="text-center px-2 py-3 font-medium">C</th>
            <th className="text-right px-4 py-3 font-medium w-32">Actions</th>
          </tr></thead>
          <tbody>{items.map(c => (
            <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono">{c.courseCode}</td>
              <td className="px-4 py-3">{editId === c.id ? <input value={editForm.courseName} onChange={e => setEditForm(ef => ({ ...ef, courseName: e.target.value }))} className="border rounded px-2 py-1 text-sm w-full" /> : c.courseName}</td>
              <td className="text-center px-2 py-3">{editId === c.id ? <input type="number" value={editForm.lectures} onChange={e => setEditForm(ef => ({ ...ef, lectures: e.target.value }))} className="border rounded px-1 py-1 text-sm w-12 text-center" /> : c.lectures}</td>
              <td className="text-center px-2 py-3">{editId === c.id ? <input type="number" value={editForm.tutorials} onChange={e => setEditForm(ef => ({ ...ef, tutorials: e.target.value }))} className="border rounded px-1 py-1 text-sm w-12 text-center" /> : c.tutorials}</td>
              <td className="text-center px-2 py-3">{editId === c.id ? <input type="number" value={editForm.labs} onChange={e => setEditForm(ef => ({ ...ef, labs: e.target.value }))} className="border rounded px-1 py-1 text-sm w-12 text-center" /> : c.labs}</td>
              <td className="text-center px-2 py-3">{editId === c.id ? <input type="number" value={editForm.credits} onChange={e => setEditForm(ef => ({ ...ef, credits: e.target.value }))} className="border rounded px-1 py-1 text-sm w-12 text-center" /> : c.credits}</td>
              <td className="px-4 py-3 text-right space-x-2">
                {editId === c.id ? (
                  <><button onClick={() => update(c.id)} className="text-green-600 hover:underline text-xs">Save</button><button onClick={() => setEditId(null)} className="text-slate-400 hover:underline text-xs">Cancel</button></>
                ) : (
                  <><button onClick={() => { setEditId(c.id); setEditForm({ courseName: c.courseName, lectures: String(c.lectures), tutorials: String(c.tutorials), labs: String(c.labs), credits: String(c.credits) }); }} className="text-indigo-600 hover:underline text-xs">Edit</button><button onClick={() => remove(c.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
              </td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-400">No courses yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
