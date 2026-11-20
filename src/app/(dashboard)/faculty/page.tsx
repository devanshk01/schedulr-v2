'use client';
import { useSession } from 'next-auth/react';
import Link from 'next/link';

export default function FacultyDashboard() {
  const { data: session } = useSession();
  return (
    <div>
      <h1 className="text-2xl font-bold mb-2">Welcome, {session?.user?.name}</h1>
      <p className="text-slate-500 mb-6">Faculty Dashboard</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/timetable" className="bg-white border rounded-xl p-5 hover:shadow-md transition">
          <h3 className="font-semibold text-indigo-700">View Timetable</h3>
          <p className="text-sm text-slate-500 mt-1">View published timetables and download Excel exports</p>
        </Link>
        <Link href="/faculty/profile" className="bg-white border rounded-xl p-5 hover:shadow-md transition">
          <h3 className="font-semibold text-indigo-700">My Profile</h3>
          <p className="text-sm text-slate-500 mt-1">Update your name, email, or password</p>
        </Link>
      </div>
    </div>
  );
}
