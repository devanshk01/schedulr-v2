'use client';
import { useEffect, useState } from 'react';
interface Batch { id: string; program: string; branch: string; semester: number; section: string | null; strength: number; }

export default function BatchesPage() {
  const [items, setItems] = useState<Batch[]>([]);
  const [form, setForm] = useState({ program: '', branch: '', semester: '', section: '', strength: '' });
  const [msg, setMsg] = useState('');
  const load = () => { fetch('/api/admin/batches').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/batches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ program: '', branch: '', semester: '', section: '', strength: '' }); load(); setMsg('Created'); } else setMsg(d.error);
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this batch?')) return;
    const res = await fetch(`/api/admin/batches/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (res.ok) { load(); setMsg('Deleted'); } else setMsg(d.error);
  };
  const s = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Batches</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-4">
        <input placeholder="Program" value={form.program} onChange={s('program')} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Branch" value={form.branch} onChange={s('branch')} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Semester" type="number" value={form.semester} onChange={s('semester')} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Section" value={form.section} onChange={s('section')} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Strength" type="number" value={form.strength} onChange={s('strength')} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Program</th><th className="text-left px-4 py-3 font-medium">Branch</th>
            <th className="text-left px-4 py-3 font-medium">Semester</th><th className="text-left px-4 py-3 font-medium">Section</th>
            <th className="text-left px-4 py-3 font-medium">Strength</th><th className="text-right px-4 py-3 font-medium">Actions</th>
          </tr></thead>
          <tbody>{items.map(b => (
            <tr key={b.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3">{b.program}</td><td className="px-4 py-3">{b.branch}</td>
              <td className="px-4 py-3">{b.semester}</td><td className="px-4 py-3">{b.section || '—'}</td>
              <td className="px-4 py-3">{b.strength}</td>
              <td className="px-4 py-3 text-right"><button onClick={() => remove(b.id)} className="text-red-600 text-xs hover:underline">Delete</button></td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No batches yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
