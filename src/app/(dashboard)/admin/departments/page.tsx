'use client';
import { useEffect, useState } from 'react';
interface Dept { id: string; departmentName: string }

export default function DepartmentsPage() {
  const [items, setItems] = useState<Dept[]>([]);
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const load = () => { fetch('/api/admin/departments').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/departments', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ departmentName: name }) });
    const d = await res.json();
    if (res.ok) { setName(''); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const update = async (id: string) => {
    const res = await fetch(`/api/admin/departments/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ departmentName: editName }) });
    if (res.ok) { setEditId(null); load(); setMsg('Updated'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this department?')) return;
    const res = await fetch(`/api/admin/departments/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Departments</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex gap-2 mb-4">
        <input placeholder="Department Name" value={name} onChange={e => setName(e.target.value)} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none flex-1" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Department Name</th>
            <th className="text-right px-4 py-3 font-medium w-32">Actions</th>
          </tr></thead>
          <tbody>{items.map(d => (
            <tr key={d.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3">{editId === d.id ? <input value={editName} onChange={e => setEditName(e.target.value)} className="border rounded px-2 py-1 text-sm" /> : d.departmentName}</td>
              <td className="px-4 py-3 text-right space-x-2">
                {editId === d.id ? (
                  <><button onClick={() => update(d.id)} className="text-green-600 hover:underline text-xs">Save</button><button onClick={() => setEditId(null)} className="text-slate-400 hover:underline text-xs">Cancel</button></>
                ) : (
                  <><button onClick={() => { setEditId(d.id); setEditName(d.departmentName); }} className="text-indigo-600 hover:underline text-xs">Edit</button><button onClick={() => remove(d.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
              </td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={2} className="px-4 py-6 text-center text-slate-400">No departments yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
