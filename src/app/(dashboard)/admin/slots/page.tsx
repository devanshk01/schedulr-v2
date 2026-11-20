'use client';
import { useEffect, useState } from 'react';
interface SlotItem { id: string; slotName: string; dayOfWeek: string; startTime: string; endTime: string; isBreak: boolean }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function SlotsPage() {
  const [items, setItems] = useState<SlotItem[]>([]);
  const [form, setForm] = useState({ slotName: '', dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00', isBreak: false });
  const [msg, setMsg] = useState('');
  const [filterDay, setFilterDay] = useState('');

  const load = () => {
    const url = filterDay ? `/api/admin/slots?dayOfWeek=${filterDay}` : '/api/admin/slots';
    fetch(url).then(r => r.json()).then(d => setItems(d.data || []));
  };
  useEffect(load, [filterDay]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/slots', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const d = await res.json();
    if (res.ok) { setForm({ slotName: '', dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00', isBreak: false }); load(); setMsg('Created'); } else setMsg(d.error);
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this slot?')) return;
    const res = await fetch(`/api/admin/slots/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Time Slots</h1>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}
      <form onSubmit={create} className="flex flex-wrap gap-2 mb-4">
        <input placeholder="Slot Name (e.g. Slot-1)" value={form.slotName} onChange={e => setForm(f => ({ ...f, slotName: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <select value={form.dayOfWeek} onChange={e => setForm(f => ({ ...f, dayOfWeek: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
          {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <input type="time" value={form.startTime} onChange={e => setForm(f => ({ ...f, startTime: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <input type="time" value={form.endTime} onChange={e => setForm(f => ({ ...f, endTime: e.target.value }))} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={form.isBreak} onChange={e => setForm(f => ({ ...f, isBreak: e.target.checked }))} /> Break</label>
        <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Add</button>
      </form>
      <div className="mb-3 flex gap-2 items-center">
        <span className="text-sm text-slate-500">Filter:</span>
        <select value={filterDay} onChange={e => setFilterDay(e.target.value)} className="rounded-lg border px-2 py-1 text-sm">
          <option value="">All Days</option>
          {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Slot Name</th>
            <th className="text-left px-4 py-3 font-medium">Day</th>
            <th className="text-left px-4 py-3 font-medium">Start</th>
            <th className="text-left px-4 py-3 font-medium">End</th>
            <th className="text-left px-4 py-3 font-medium">Break</th>
            <th className="text-right px-4 py-3 font-medium w-20">Actions</th>
          </tr></thead>
          <tbody>{items.map(s => (
            <tr key={s.id} className={`border-b last:border-0 hover:bg-slate-50 ${s.isBreak ? 'bg-amber-50' : ''}`}>
              <td className="px-4 py-3 font-mono">{s.slotName}</td>
              <td className="px-4 py-3">{s.dayOfWeek}</td>
              <td className="px-4 py-3">{s.startTime}</td>
              <td className="px-4 py-3">{s.endTime}</td>
              <td className="px-4 py-3">{s.isBreak ? '☕ Yes' : ''}</td>
              <td className="px-4 py-3 text-right"><button onClick={() => remove(s.id)} className="text-red-600 hover:underline text-xs">Delete</button></td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-400">No slots yet</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
