import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await auth();
  if (session?.user) {
    const role = session.user.role;
    if (role === "admin") redirect("/admin");
    if (role === "faculty") redirect("/faculty");
    redirect("/student");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="max-w-md w-full text-center space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-indigo-700">University Timetable Generator</h1>
          <p className="mt-2 text-slate-500">Automated scheduling for academic institutions</p>
        </div>
        <div className="flex flex-col gap-3">
          <Link href="/login" className="block w-full rounded-lg bg-indigo-600 px-4 py-3 text-center text-white font-medium hover:bg-indigo-700 transition">
            Sign In
          </Link>
          <Link href="/register" className="block w-full rounded-lg border border-indigo-600 px-4 py-3 text-center text-indigo-600 font-medium hover:bg-indigo-50 transition">
            Create Account
          </Link>
        </div>
      </div>
    </div>
  );
}
