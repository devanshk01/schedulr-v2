'use client';
import { useEffect, useState } from 'react';

interface Category { id: string; categoryName: string; }

export default function CategoriesPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => { fetch('/api/admin/categories').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ categoryName: name }) });
    const d = await res.json();
    if (res.ok) { setName(''); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const update = async (id: string) => {
    const res = await fetch(`/api/admin/categories/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ categoryName: editName }) });
    const d = await res.json();
    if (res.ok) { setEditId(null); load(); setMsg('Updated'); } else setMsg(d.error);
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this category?')) return;
    const res = await fetch(`/api/admin/categories/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (res.ok) { load(); setMsg('Deleted'); } else setMsg(d.error);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Categories</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex gap-2 mb-4">
        <input placeholder="Category Name" value={name} onChange={e => setName(e.target.value)} required className="rounded-lg border px-3 py-2 text-sm flex-1 max-w-xs focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr><th className="text-left px-4 py-3 font-medium">Category Name</th><th className="text-right px-4 py-3 font-medium">Actions</th></tr></thead>
          <tbody>
            {items.map(c => (
              <tr key={c.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3">{editId === c.id ? <input value={editName} onChange={e => setEditName(e.target.value)} className="border rounded px-2 py-1 text-sm" /> : c.categoryName}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  {editId === c.id ? <>
                    <button onClick={() => update(c.id)} className="text-green-600 text-xs hover:underline">Save</button>
                    <button onClick={() => setEditId(null)} className="text-slate-400 text-xs hover:underline">Cancel</button>
                  </> : <>
                    <button onClick={() => { setEditId(c.id); setEditName(c.categoryName); }} className="text-indigo-600 text-xs hover:underline">Edit</button>
                    <button onClick={() => remove(c.id)} className="text-red-600 text-xs hover:underline">Delete</button>
                  </>}
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={2} className="px-4 py-6 text-center text-slate-400">No categories yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
