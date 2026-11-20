'use client';
import { useState } from 'react';

const ENTITIES = [
  { value: 'departments', label: 'Departments', headers: 'Department Name' },
  { value: 'categories', label: 'Categories', headers: 'Category Name' },
  { value: 'courses', label: 'Courses', headers: 'Course Code, Course Name, L, T, P, C' },
  { value: 'faculty', label: 'Faculty', headers: 'Faculty Code, Faculty Name, Faculty Email, Max Load' },
  { value: 'batches', label: 'Batches', headers: 'Program, Branch, Semester, Section, Strength' },
  { value: 'classrooms', label: 'Classrooms', headers: 'Classroom Name, Capacity, Room Type' },
  { value: 'slots', label: 'Time Slots', headers: 'Slot Name, Day of Week, Start Time, End Time, Is Break' },
  { value: 'faculty-course', label: 'Faculty-Course Mapping', headers: 'Faculty Code, Course Code' },
  { value: 'batch-course', label: 'Batch-Course Mapping', headers: 'Course Code, Program, Branch, Semester, Section, Category, Students Enrolled' },
  { value: 'course-slots', label: 'Course Slot Assignments', headers: 'Course Code, Slot Number' },
];

interface RowError { row: number; field: string; issue: string; value?: string }
interface ValidationResult { totalRows: number; validRows?: number; errors: RowError[]; preview?: Record<string,string>[]; ready?: boolean; created?: number; skipped?: number }

export default function CSVImportPage() {
  const [entity, setEntity] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async (action: 'validate' | 'import') => {
    if (!entity || !file) { setMsg('Select entity type and file'); return; }
    setLoading(true); setMsg('');
    const formData = new FormData();
    formData.append('entityType', entity);
    formData.append('file', file);
    formData.append('action', action);
    try {
      const res = await fetch('/api/admin/csv-import', { method: 'POST', body: formData });
      const d = await res.json();
      if (res.ok) {
        setResult(d.data);
        if (action === 'import') setMsg(`Import complete: ${d.data.created} created, ${d.data.skipped} skipped`);
      } else { setMsg(d.error || 'Error'); setResult(null); }
    } catch { setMsg('Request failed'); }
    setLoading(false);
  };

  const downloadTemplate = (ent: typeof ENTITIES[0]) => {
    const csv = ent.headers + '\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `${ent.value}_template.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const selectedEntity = ENTITIES.find(e => e.value === entity);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">CSV Import</h1>
      <p className="text-slate-500 text-sm mb-4">Import bulk data via CSV. Download a template, fill it in, then validate and import.</p>
      {msg && <div className="mb-3 p-2 bg-blue-50 text-blue-700 rounded text-sm">{msg} <button onClick={() => setMsg('')} className="ml-2 underline">×</button></div>}

      {/* Template downloads */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-slate-700 mb-2">📄 Download CSV Templates</h2>
        <div className="flex flex-wrap gap-2">
          {ENTITIES.map(e => (
            <button key={e.value} onClick={() => downloadTemplate(e)} className="text-xs bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition">{e.label}</button>
          ))}
        </div>
      </div>

      {/* Upload form */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Entity Type</label>
            <select value={entity} onChange={e => { setEntity(e.target.value); setResult(null); }} className="rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none min-w-[200px]">
              <option value="">Select type...</option>
              {ENTITIES.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">CSV File</label>
            <input type="file" accept=".csv" onChange={e => { setFile(e.target.files?.[0] || null); setResult(null); }} className="text-sm" />
          </div>
          <button onClick={() => submit('validate')} disabled={loading || !entity || !file} className="bg-amber-500 text-white px-4 py-2 rounded-lg text-sm hover:bg-amber-600 disabled:opacity-50">
            {loading ? 'Processing...' : 'Validate'}
          </button>
          {result?.ready && (
            <button onClick={() => submit('import')} disabled={loading} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 disabled:opacity-50">
              Import {result.totalRows} rows
            </button>
          )}
        </div>
        {selectedEntity && <p className="text-xs text-slate-400 mt-2">Expected headers: {selectedEntity.headers}</p>}
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="bg-white rounded-xl shadow-sm border p-4">
            <h3 className="font-semibold text-sm mb-2">Results</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="bg-slate-50 rounded-lg p-3"><div className="text-slate-500 text-xs">Total Rows</div><div className="font-bold text-lg">{result.totalRows}</div></div>
              {result.validRows !== undefined && <div className="bg-green-50 rounded-lg p-3"><div className="text-green-600 text-xs">Valid</div><div className="font-bold text-lg text-green-700">{result.validRows}</div></div>}
              {result.created !== undefined && <div className="bg-green-50 rounded-lg p-3"><div className="text-green-600 text-xs">Created</div><div className="font-bold text-lg text-green-700">{result.created}</div></div>}
              {result.skipped !== undefined && <div className="bg-amber-50 rounded-lg p-3"><div className="text-amber-600 text-xs">Skipped</div><div className="font-bold text-lg text-amber-700">{result.skipped}</div></div>}
              <div className={`rounded-lg p-3 ${result.errors.length > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
                <div className={`text-xs ${result.errors.length > 0 ? 'text-red-600' : 'text-green-600'}`}>Errors</div>
                <div className={`font-bold text-lg ${result.errors.length > 0 ? 'text-red-700' : 'text-green-700'}`}>{result.errors.length}</div>
              </div>
            </div>
          </div>

          {/* Preview */}
          {result.preview && result.preview.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border p-4">
              <h3 className="font-semibold text-sm mb-2">Preview (first 5 rows)</h3>
              <div className="overflow-x-auto">
                <table className="text-xs w-full">
                  <thead><tr>{Object.keys(result.preview[0]).map(h => <th key={h} className="text-left px-2 py-1 bg-slate-50 font-medium">{h}</th>)}</tr></thead>
                  <tbody>{result.preview.map((r, i) => <tr key={i} className="border-t">{Object.values(r).map((v, j) => <td key={j} className="px-2 py-1">{v}</td>)}</tr>)}</tbody>
                </table>
              </div>
            </div>
          )}

          {/* Errors */}
          {result.errors.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm border p-4">
              <h3 className="font-semibold text-sm mb-2 text-red-600">Errors</h3>
              <div className="overflow-x-auto max-h-60 overflow-y-auto">
                <table className="text-xs w-full">
                  <thead><tr>
                    <th className="text-left px-2 py-1 bg-slate-50 font-medium">Row</th>
                    <th className="text-left px-2 py-1 bg-slate-50 font-medium">Field</th>
                    <th className="text-left px-2 py-1 bg-slate-50 font-medium">Issue</th>
                    <th className="text-left px-2 py-1 bg-slate-50 font-medium">Value</th>
                  </tr></thead>
                  <tbody>{result.errors.map((e, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-2 py-1">{e.row}</td>
                      <td className="px-2 py-1 font-mono">{e.field}</td>
                      <td className="px-2 py-1 text-red-600">{e.issue}</td>
                      <td className="px-2 py-1">{e.value || ''}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
