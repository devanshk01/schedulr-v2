'use client';
import { useSession } from 'next-auth/react';
import Link from 'next/link';

export default function StudentDashboard() {
  const { data: session } = useSession();
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Welcome, {session?.user?.name}</h1>
      <p className="text-slate-500 mb-6">Student Dashboard</p>
      <Link href="/timetable" className="inline-block bg-white border rounded-xl p-5 hover:shadow-md transition">
        <h3 className="font-semibold text-indigo-700">View Published Timetables</h3>
        <p className="text-sm text-slate-500 mt-1">View and download timetables as Excel files</p>
      </Link>
    </div>
  );
}
