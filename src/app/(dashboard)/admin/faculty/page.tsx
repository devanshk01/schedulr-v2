'use client';
import { useEffect, useState } from 'react';
interface FacultyItem { id: string; facultyCode: string; facultyName: string; facultyEmail: string | null; maxLoad: number }

export default function FacultyPage() {
  const [items, setItems] = useState<FacultyItem[]>([]);
  const [form, setForm] = useState({ facultyCode: '', facultyName: '', facultyEmail: '', maxLoad: '20' });
  const [msg, setMsg] = useState('');
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ facultyName: '', facultyEmail: '', maxLoad: '20' });

  const load = () => {
    const url = search ? `/api/admin/faculty?search=${encodeURIComponent(search)}` : '/api/admin/faculty';
    fetch(url).then(r => r.json()).then(d => setItems(d.data || []));
  };
  useEffect(load, [search]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/faculty', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ facultyCode: '', facultyName: '', facultyEmail: '', maxLoad: '20' }); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const update = async (id: string) => {
    const res = await fetch(`/api/admin/faculty/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editForm) });
    if (res.ok) { setEditId(null); load(); setMsg('Updated'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this faculty member?')) return;
    const res = await fetch(`/api/admin/faculty/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Faculty</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <input placeholder="Faculty Code" value={form.facultyCode} onChange={e => setForm(f => ({ ...f, facultyCode: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none w-28" />
        <input placeholder="Faculty Name" value={form.facultyName} onChange={e => setForm(f => ({ ...f, facultyName: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Email (optional)" value={form.facultyEmail} onChange={e => setForm(f => ({ ...f, facultyEmail: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input placeholder="Max Load" type="number" value={form.maxLoad} onChange={e => setForm(f => ({ ...f, maxLoad: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="mb-3">
        <input placeholder="Search by code or name..." value={search} onChange={e => setSearch(e.target.value)} className="rounded-lg border px-3 py-2 text-sm w-64 focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
      </div>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Code</th>
            <th className="text-left px-4 py-3 font-medium">Name</th>
            <th className="text-left px-4 py-3 font-medium">Email</th>
            <th className="text-left px-4 py-3 font-medium">Max Load</th>
            <th className="text-right px-4 py-3 font-medium w-32">Actions</th>
          </tr></thead>
          <tbody>{items.map(f => (
            <tr key={f.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-mono">{f.facultyCode}</td>
              <td className="px-4 py-3">{editId === f.id ? <input value={editForm.facultyName} onChange={e => setEditForm(ef => ({ ...ef, facultyName: e.target.value }))} className="border rounded px-2 py-1 text-sm w-full" /> : f.facultyName}</td>
              <td className="px-4 py-3">{editId === f.id ? <input value={editForm.facultyEmail} onChange={e => setEditForm(ef => ({ ...ef, facultyEmail: e.target.value }))} className="border rounded px-2 py-1 text-sm w-full" /> : (f.facultyEmail || '—')}</td>
              <td className="px-4 py-3">{editId === f.id ? <input type="number" value={editForm.maxLoad} onChange={e => setEditForm(ef => ({ ...ef, maxLoad: e.target.value }))} className="border rounded px-2 py-1 text-sm w-16" /> : f.maxLoad}</td>
              <td className="px-4 py-3 text-right space-x-2">
                {editId === f.id ? (
                  <><button onClick={() => update(f.id)} className="text-green-600 hover:underline text-xs">Save</button><button onClick={() => setEditId(null)} className="text-slate-400 hover:underline text-xs">Cancel</button></>
                ) : (
                  <><button onClick={() => { setEditId(f.id); setEditForm({ facultyName: f.facultyName, facultyEmail: f.facultyEmail || '', maxLoad: String(f.maxLoad) }); }} className="text-indigo-600 hover:underline text-xs">Edit</button><button onClick={() => remove(f.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
              </td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">No faculty yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
