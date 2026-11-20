'use client';
import { useSession, signOut } from 'next-auth/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

const adminLinks = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/departments', label: 'Departments' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/batches', label: 'Batches' },
  { href: '/admin/slots', label: 'Slots' },
  { href: '/admin/faculty', label: 'Faculty' },
  { href: '/admin/courses', label: 'Courses' },
  { href: '/admin/classrooms', label: 'Classrooms' },
  { href: '/admin/faculty-course', label: 'Faculty-Course' },
  { href: '/admin/batch-course', label: 'Batch-Course' },
  { href: '/admin/course-slots', label: 'Course Slots' },
  { href: '/admin/csv-import', label: 'CSV Import' },
  { href: '/admin/generate', label: 'Generate' },
  { href: '/admin/timetable', label: 'Timetable Mgmt' },
  { href: '/timetable', label: 'View Timetable' },
];

const facultyLinks = [
  { href: '/faculty', label: 'Dashboard' },
  { href: '/faculty/profile', label: 'Profile' },
  { href: '/timetable', label: 'View Timetable' },
];

const studentLinks = [
  { href: '/student', label: 'Dashboard' },
  { href: '/timetable', label: 'View Timetable' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const role = session?.user?.role || 'student';
  const links = role === 'admin' ? adminLinks : role === 'faculty' ? facultyLinks : studentLinks;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top navbar */}
      <header className="bg-indigo-700 text-white shadow-md">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-1 hover:bg-indigo-600 rounded">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <Link href="/" className="font-bold text-lg">Schedulr</Link>
            <span className="hidden sm:inline text-indigo-200 text-sm">University Timetable Generator</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline">{session?.user?.name}</span>
            <span className="bg-indigo-500 text-xs px-2 py-0.5 rounded-full capitalize">{role}</span>
            <button onClick={() => signOut({ callbackUrl: '/login' })} className="hover:bg-indigo-600 px-3 py-1.5 rounded-lg transition text-sm">Sign Out</button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'block' : 'hidden'} lg:block w-56 bg-white border-r shadow-sm flex-shrink-0`}>
          <nav className="p-3 space-y-1">
            {links.map(link => (
              <Link key={link.href} href={link.href}
                className={`block px-3 py-2 rounded-lg text-sm transition ${pathname === link.href ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-600 hover:bg-slate-50'}`}>
                {link.label}
              </Link>
            ))}
          </nav>
        </aside>

        {/* Main content */}
        <main className="flex-1 p-6 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
