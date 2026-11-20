'use client';
import { useEffect, useState } from 'react';
interface Classroom { id: string; classroomName: string; capacity: number; roomType: string }

export default function ClassroomsPage() {
  const [items, setItems] = useState<Classroom[]>([]);
  const [form, setForm] = useState({ classroomName: '', capacity: '', roomType: 'classroom' });
  const [msg, setMsg] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ classroomName: '', capacity: '', roomType: 'classroom' });

  const load = () => { fetch('/api/admin/classrooms').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/classrooms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ classroomName: '', capacity: '', roomType: 'classroom' }); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const update = async (id: string) => {
    const res = await fetch(`/api/admin/classrooms/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) });
    if (res.ok) { setEditId(null); load(); setMsg('Updated'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this classroom?')) return;
    const res = await fetch(`/api/admin/classrooms/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Classrooms</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <input placeholder="Classroom Name" value={form.classroomName} onChange={e => setForm(f => ({ ...f, classroomName: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Capacity" type="number" value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <select value={form.roomType} onChange={e => setForm(f => ({ ...f, roomType: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
          <option value="classroom">Classroom</option><option value="lab">Lab</option>
        </select>
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Classroom Name</th>
            <th className="text-left px-4 py-3 font-medium">Capacity</th>
            <th className="text-left px-4 py-3 font-medium">Room Type</th>
            <th className="text-right px-4 py-3 font-medium w-32">Actions</th>
          </tr></thead>
          <tbody>{items.map(c => (
            <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono">{editId === c.id ? <input value={editForm.classroomName} onChange={e => setEditForm(ef => ({ ...ef, classroomName: e.target.value }))} className="border rounded px-2 py-1 text-sm" /> : c.classroomName}</td>
              <td className="px-4 py-3">{editId === c.id ? <input type="number" value={editForm.capacity} onChange={e => setEditForm(ef => ({ ...ef, capacity: e.target.value }))} className="border rounded px-2 py-1 text-sm w-20" /> : c.capacity}</td>
              <td className="px-4 py-3 capitalize">{editId === c.id ? <select value={editForm.roomType} onChange={e => setEditForm(ef => ({ ...ef, roomType: e.target.value }))} className="border rounded px-2 py-1 text-sm"><option value="classroom">Classroom</option><option value="lab">Lab</option></select> : c.roomType}</td>
              <td className="px-4 py-3 text-right space-x-2">
                {editId === c.id ? (
                  <><button onClick={() => update(c.id)} className="text-green-600 hover:underline text-xs">Save</button><button onClick={() => setEditId(null)} className="text-slate-400 hover:underline text-xs">Cancel</button></>
                ) : (
                  <><button onClick={() => { setEditId(c.id); setEditForm({ classroomName: c.classroomName, capacity: String(c.capacity), roomType: c.roomType }); }} className="text-indigo-600 hover:underline text-xs">Edit</button><button onClick={() => remove(c.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
              </td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">No classrooms yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
