'use client';
import { useState, useEffect } from 'react';

export default function FacultyProfile() {
  const [profile, setProfile] = useState<{ name: string; email: string; username: string; role: string } | null>(null);
  const [form, setForm] = useState({ name: '', email: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetch('/api/profile').then(r => r.json()).then(d => {
      if (d.data) { setProfile(d.data); setForm({ name: d.data.name || '', email: d.data.email }); }
    });
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setErr('');
    const res = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const data = await res.json();
    if (res.ok) setMsg('Profile updated'); else setErr(data.error || 'Failed');
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setErr('');
    if (pwForm.newPassword.length < 6) { setErr('Password must be at least 6 characters'); return; }
    const res = await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pwForm) });
    const data = await res.json();
    if (res.ok) { setMsg('Password changed'); setPwForm({ currentPassword: '', newPassword: '' }); } else setErr(data.error || 'Failed');
  };

  if (!profile) return <div className="text-slate-400">Loading...</div>;

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold mb-6">My Profile</h1>
      {msg && <div className="mb-3 p-3 bg-green-50 text-green-700 rounded-lg text-sm">{msg}</div>}
      {err && <div className="mb-3 p-3 bg-red-50 text-red-700 rounded-lg text-sm">{err}</div>}

      <div className="bg-white border rounded-xl p-5 mb-4">
        <div className="text-sm text-slate-500 mb-1">Role: <span className="capitalize font-medium text-slate-700">{profile.role}</span></div>
        <div className="text-sm text-slate-500 mb-4">Username: <span className="font-medium text-slate-700">{profile.username}</span></div>
        <form onSubmit={saveProfile} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>
          <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Save Changes</button>
        </form>
      </div>

      <div className="bg-white border rounded-xl p-5">
        <h2 className="font-semibold mb-3">Change Password</h2>
        <form onSubmit={changePassword} className="space-y-3">
          <input type="password" placeholder="Current password" value={pwForm.currentPassword}
            onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          <input type="password" placeholder="New password" value={pwForm.newPassword}
            onChange={e => setPwForm(f => ({ ...f, newPassword: e.target.value }))}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          <button type="submit" className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">Change Password</button>
        </form>
      </div>
    </div>
  );
}
