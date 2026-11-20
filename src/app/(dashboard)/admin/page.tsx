'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminDashboard() {
  const [stats, setStats] = useState<Record<string, number>>({});
  useEffect(() => {
    Promise.all([
      fetch('/api/admin/departments').then(r => r.json()),
      fetch('/api/admin/categories').then(r => r.json()),
      fetch('/api/admin/batches').then(r => r.json()),
      fetch('/api/admin/faculty').then(r => r.json()),
      fetch('/api/admin/courses').then(r => r.json()),
      fetch('/api/admin/classrooms').then(r => r.json()),
      fetch('/api/admin/slots').then(r => r.json()),
      fetch('/api/admin/faculty-course').then(r => r.json()),
      fetch('/api/admin/batch-course').then(r => r.json()),
      fetch('/api/admin/users').then(r => r.json()),
      fetch('/api/admin/timetable').then(r => r.json()),
    ]).then(([dep, cat, bat, fac, crs, cls, slt, fc, bc, usr, tt]) => {
      setStats({
        departments: dep.data?.length || 0,
        categories: cat.data?.length || 0,
        batches: bat.data?.length || 0,
        faculty: fac.data?.length || 0,
        courses: crs.data?.length || 0,
        classrooms: cls.data?.length || 0,
        slots: slt.data?.length || 0,
        facultyCourse: fc.data?.length || 0,
        batchCourse: bc.data?.length || 0,
        users: usr.data?.total || usr.data?.length || 0,
        timetables: tt.data?.length || 0,
      });
    }).catch(() => {});
  }, []);

  const cards = [
    { label: 'Departments', value: stats.departments, href: '/admin/departments', color: 'bg-cyan-50 text-cyan-700' },
    { label: 'Categories', value: stats.categories, href: '/admin/categories', color: 'bg-blue-50 text-blue-700' },
    { label: 'Batches', value: stats.batches, href: '/admin/batches', color: 'bg-green-50 text-green-700' },
    { label: 'Faculty', value: stats.faculty, href: '/admin/faculty', color: 'bg-purple-50 text-purple-700' },
    { label: 'Courses', value: stats.courses, href: '/admin/courses', color: 'bg-orange-50 text-orange-700' },
    { label: 'Classrooms', value: stats.classrooms, href: '/admin/classrooms', color: 'bg-teal-50 text-teal-700' },
    { label: 'Time Slots', value: stats.slots, href: '/admin/slots', color: 'bg-amber-50 text-amber-700' },
    { label: 'Faculty-Course', value: stats.facultyCourse, href: '/admin/faculty-course', color: 'bg-indigo-50 text-indigo-700' },
    { label: 'Batch-Course', value: stats.batchCourse, href: '/admin/batch-course', color: 'bg-rose-50 text-rose-700' },
    { label: 'Users', value: stats.users, href: '/admin/users', color: 'bg-pink-50 text-pink-700' },
    { label: 'Timetables', value: stats.timetables, href: '/admin/timetable', color: 'bg-violet-50 text-violet-700' },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Admin Dashboard</h1>
      <p className="text-slate-500 text-sm mb-6">University Timetable Management System — Overview</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
        {cards.map(c => (
          <Link key={c.label} href={c.href} className={`${c.color} rounded-xl p-5 hover:shadow-md transition`}>
            <div className="text-3xl font-bold">{c.value ?? '—'}</div>
            <div className="text-sm mt-1">{c.label}</div>
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/admin/generate" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700">⚡ Generate Timetable</Link>
        <Link href="/admin/csv-import" className="bg-white border px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50">📄 Import CSV</Link>
        <Link href="/admin/timetable" className="bg-white border px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50">📋 Manage Timetables</Link>
        <Link href="/admin/users" className="bg-white border px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50">👥 Manage Users</Link>
        <Link href="/timetable" className="bg-white border px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-50">🔍 View Timetable</Link>
      </div>
    </div>
  );
}
