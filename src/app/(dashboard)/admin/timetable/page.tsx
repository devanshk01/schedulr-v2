'use client';
import { useEffect, useState } from 'react';

interface TimetableItem {
  id: string; name: string; academicTerm: string; status: string; qualityScore: number | null;
  totalSessions: number; scheduledSessions: number; unscheduledSessions: number;
  generatedAt: string | null; publishedAt: string | null; createdAt: string;
  _count: { entries: number; conflicts: number };
}

export default function TimetableManagementPage() {
  const [items, setItems] = useState<TimetableItem[]>([]);
  const [msg, setMsg] = useState('');

  const load = () => { fetch('/api/admin/timetable').then(r => r.json()).then(d => setItems(d.data || [])); };
  useEffect(load, []);

  const updateStatus = async (id: string, status: string) => {
    const action = status === 'published' ? 'publish' : status === 'archived' ? 'archive' : 'unpublish';
    if (!confirm(`Are you sure you want to ${action} this timetable?`)) return;
    const res = await fetch(`/api/admin/timetable/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    if (res.ok) { load(); setMsg(`Timetable ${action}ed`); } else { const d = await res.json(); setMsg(d.error); }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this timetable? This cannot be undone.')) return;
    const res = await fetch(`/api/admin/timetable/${id}`, { method: 'DELETE' });
    if (res.ok) { load(); setMsg('Deleted'); } else { const d = await res.json(); setMsg(d.error); }
  };

  const statusBadge = (status: string) => {
    const cls = status === 'published' ? 'bg-green-100 text-green-700' : status === 'archived' ? 'bg-slate-100 text-slate-500' : 'bg-amber-100 text-amber-700';
    return <span className={`text-xs px-2 py-0.5 rounded-full ${cls} capitalize`}>{status}</span>;
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Timetable Management</h1>
      <p className="text-slate-500 text-sm mb-4">Manage generated timetables. Publish a timetable to make it visible to Faculty and Students.</p>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}

      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b"><tr>
            <th className="text-left px-4 py-3 font-medium">Name</th>
            <th className="text-left px-4 py-3 font-medium">Term</th>
            <th className="text-left px-4 py-3 font-medium">Status</th>
            <th className="text-left px-4 py-3 font-medium">Quality</th>
            <th className="text-left px-4 py-3 font-medium">Sessions</th>
            <th className="text-left px-4 py-3 font-medium">Conflicts</th>
            <th className="text-left px-4 py-3 font-medium">Generated</th>
            <th className="text-right px-4 py-3 font-medium">Actions</th>
          </tr></thead>
          <tbody>{items.map(t => (
            <tr key={t.id} className="border-b last:border-0 hover:bg-slate-50">
              <td className="px-4 py-3 font-medium">{t.name}</td>
              <td className="px-4 py-3">{t.academicTerm}</td>
              <td className="px-4 py-3">{statusBadge(t.status)}</td>
              <td className="px-4 py-3">{t.qualityScore !== null ? `${t.qualityScore}/100` : '—'}</td>
              <td className="px-4 py-3"><span className="text-green-600">{t.scheduledSessions}</span>/{t.totalSessions}</td>
              <td className="px-4 py-3">{t._count.conflicts > 0 ? <span className="text-red-600">{t._count.conflicts}</span> : <span className="text-green-600">0</span>}</td>
              <td className="px-4 py-3 text-xs text-slate-400">{t.generatedAt ? new Date(t.generatedAt).toLocaleString() : '—'}</td>
              <td className="px-4 py-3 text-right space-x-1">
                {t.status === 'draft' && (
                  <><button onClick={() => updateStatus(t.id, 'published')} className="text-green-600 hover:underline text-xs font-medium">Publish</button>
                  <button onClick={() => updateStatus(t.id, 'archived')} className="text-slate-500 hover:underline text-xs">Archive</button>
                  <button onClick={() => remove(t.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
                {t.status === 'published' && (
                  <button onClick={() => updateStatus(t.id, 'draft')} className="text-amber-600 hover:underline text-xs font-medium">Unpublish</button>
                )}
                {t.status === 'archived' && (
                  <><button onClick={() => updateStatus(t.id, 'draft')} className="text-indigo-600 hover:underline text-xs">Restore</button>
                  <button onClick={() => remove(t.id)} className="text-red-600 hover:underline text-xs">Delete</button></>
                )}
              </td>
            </tr>
          ))}{items.length === 0 && <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-400">No timetables yet. Go to Generate to create one.</td></tr>}</tbody>
        </table>
      </div>
    </div>
  );
}
