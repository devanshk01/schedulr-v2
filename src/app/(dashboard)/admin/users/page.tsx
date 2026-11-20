'use client';
import { useEffect, useState } from 'react';

interface User { id: string; email: string; username: string; name: string; role: string; isActive: boolean; createdAt: string; }

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => {
    fetch(`/api/admin/users?search=${search}`).then(r => r.json()).then(d => setUsers(d.data?.users || [])).catch(() => {});
  };
  useEffect(load, [search]);

  const updateRole = async (id: string, role: string) => {
    const res = await fetch(`/api/admin/users/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setMsg(`Role updated to ${role}`);
    load();
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    const res = await fetch(`/api/admin/users/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isActive }) });
    const data = await res.json();
    if (!res.ok) { setMsg(data.error); return; }
    setMsg(isActive ? 'User enabled' : 'User disabled');
    load();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">User Management</h1>
      {msg && <div className="mb-3 p-3 bg-blue-50 text-blue-700 rounded-lg text-sm">{msg}<button className="ml-2 underline" onClick={() => setMsg('')}>dismiss</button></div>}
      <input placeholder="Search by email, username, or name..." value={search} onChange={e => setSearch(e.target.value)}
        className="w-full max-w-md mb-4 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
      <div className="bg-white rounded-xl shadow-sm border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 font-medium">Username</th>
              <th className="text-left px-4 py-3 font-medium">Email</th>
              <th className="text-left px-4 py-3 font-medium">Name</th>
              <th className="text-left px-4 py-3 font-medium">Role</th>
              <th className="text-left px-4 py-3 font-medium">Status</th>
              <th className="text-left px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3">{u.username}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.name}</td>
                <td className="px-4 py-3">
                  <select value={u.role} onChange={e => updateRole(u.id, e.target.value)}
                    className="border rounded px-2 py-1 text-xs capitalize">
                    <option value="admin">Admin</option>
                    <option value="faculty">Faculty</option>
                    <option value="student">Student</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${u.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                    {u.isActive ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <button onClick={() => toggleActive(u.id, !u.isActive)}
                    className="text-xs text-indigo-600 hover:underline">
                    {u.isActive ? 'Disable' : 'Enable'}
                  </button>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No users found</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
