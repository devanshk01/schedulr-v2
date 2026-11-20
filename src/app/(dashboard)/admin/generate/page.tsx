'use client';
import { useState } from 'react';

interface ConflictInfo { courseCode: string; courseName: string; batchLabel: string; facultyCode: string | null; reason: string; severity: string }
interface GenStats { totalSessions: number; scheduledSessions: number; unscheduledSessions: number; qualityScore: number; durationMs: number; hillClimbIterations: number }
interface GenResult { timetableId: string; name: string; stats: GenStats; conflicts: ConflictInfo[] }

export default function GenerateTimetablePage() {
  const [name, setName] = useState('');
  const [term, setTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<GenResult | null>(null);
  const [error, setError] = useState('');

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setResult(null);
    try {
      const res = await fetch('/api/admin/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, academicTerm: term }),
      });
      const d = await res.json();
      if (res.ok) { setResult(d.data); } else { setError(d.error || 'Generation failed'); }
    } catch { setError('Request failed'); }
    setLoading(false);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Generate Timetable</h1>
      <p className="text-slate-500 text-sm mb-6">Run the scheduling engine to generate an optimized timetable from your master data.</p>

      {error && <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-200">{error}</div>}

      <form onSubmit={generate} className="bg-white rounded-xl shadow-sm border p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1">Timetable Name</label>
            <input value={name} onChange={e => setName(e.target.value)} required placeholder="e.g., Winter 2026 Timetable" className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1">Academic Term</label>
            <input value={term} onChange={e => setTerm(e.target.value)} required placeholder="e.g., Winter '26" className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none" />
          </div>
        </div>
        <button type="submit" disabled={loading} className="bg-indigo-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2">
          {loading && <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>}
          {loading ? 'Generating...' : '⚡ Generate Timetable'}
        </button>
      </form>

      {result && (
        <div className="space-y-4">
          {/* Stats */}
          <div className="bg-white rounded-xl shadow-sm border p-5">
            <h2 className="font-semibold text-lg mb-3">Generation Results</h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
              <div className="bg-indigo-50 rounded-lg p-3"><div className="text-indigo-500 text-xs">Total Sessions</div><div className="font-bold text-xl">{result.stats.totalSessions}</div></div>
              <div className="bg-green-50 rounded-lg p-3"><div className="text-green-500 text-xs">Scheduled</div><div className="font-bold text-xl text-green-700">{result.stats.scheduledSessions}</div></div>
              <div className={`rounded-lg p-3 ${result.stats.unscheduledSessions > 0 ? 'bg-red-50' : 'bg-green-50'}`}><div className={`text-xs ${result.stats.unscheduledSessions > 0 ? 'text-red-500' : 'text-green-500'}`}>Unscheduled</div><div className={`font-bold text-xl ${result.stats.unscheduledSessions > 0 ? 'text-red-700' : 'text-green-700'}`}>{result.stats.unscheduledSessions}</div></div>
              <div className="bg-purple-50 rounded-lg p-3"><div className="text-purple-500 text-xs">Quality Score</div><div className="font-bold text-xl">{result.stats.qualityScore}/100</div></div>
              <div className="bg-slate-50 rounded-lg p-3"><div className="text-slate-500 text-xs">Duration</div><div className="font-bold text-xl">{result.stats.durationMs}ms</div></div>
            </div>
            <p className="text-xs text-slate-400 mt-2">Hill-climb iterations: {result.stats.hillClimbIterations} • Timetable saved as draft</p>
          </div>

          {/* Conflicts */}
          {result.conflicts.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border p-5">
              <h3 className="font-semibold text-sm mb-2 text-red-600">⚠ Unscheduled Sessions ({result.conflicts.length})</h3>
              <div className="overflow-x-auto max-h-60 overflow-y-auto">
                <table className="text-xs w-full">
                  <thead><tr>
                    <th className="text-left px-2 py-1 bg-slate-50">Course</th>
                    <th className="text-left px-2 py-1 bg-slate-50">Batch</th>
                    <th className="text-left px-2 py-1 bg-slate-50">Faculty</th>
                    <th className="text-left px-2 py-1 bg-slate-50">Reason</th>
                  </tr></thead>
                  <tbody>{result.conflicts.map((c, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-2 py-1 font-mono">{c.courseCode}</td>
                      <td className="px-2 py-1">{c.batchLabel}</td>
                      <td className="px-2 py-1">{c.facultyCode || '—'}</td>
                      <td className="px-2 py-1 text-red-600">{c.reason}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          <div className="text-sm">
            <a href="/admin/timetable" className="text-indigo-600 hover:underline">→ Go to Timetable Management to publish</a>
          </div>
        </div>
      )}
    </div>
  );
}
