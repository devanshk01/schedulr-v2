'use client';
import { useState, useEffect, useCallback } from 'react';

interface Course {
  id: string;
  courseCode: string;
  courseName: string;
  lectures: number;
  tutorials: number;
  labs: number;
  credits: number;
}

interface Assignment {
  id: string;
  courseId: string;
  slotNumber: number;
  course: Course;
}

interface SlotConfig {
  id: string;
  totalSlots: number;
  name: string;
  isActive: boolean;
  assignments: Assignment[];
}

interface ValidationError {
  rule: string;
  slotNumber: number;
  message: string;
  courses: string[];
}

export default function CourseSlotsPage() {
  const [config, setConfig] = useState<SlotConfig | null>(null);
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [totalSlots, setTotalSlots] = useState(8);
  const [configName, setConfigName] = useState('Default Config');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationResult, setValidationResult] = useState<{ valid: boolean; errors: ValidationError[] } | null>(null);
  const [validating, setValidating] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchTerms, setSearchTerms] = useState<Record<number, string>>({});

  const fetchData = useCallback(async () => {
    try {
      const [configRes, coursesRes] = await Promise.all([
        fetch('/api/admin/course-slots'),
        fetch('/api/admin/courses'),
      ]);
      const configData = await configRes.json();
      const coursesData = await coursesRes.json();

      if (configData.data?.config) {
        setConfig(configData.data.config);
        setTotalSlots(configData.data.config.totalSlots);
        setConfigName(configData.data.config.name);
      } else {
        setConfig(null);
      }
      setAllCourses(coursesData.data || []);
    } catch {
      setMessage({ type: 'error', text: 'Failed to load data' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const createOrUpdateConfig = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/course-slots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ totalSlots, name: configName }),
      });
      const data = await res.json();
      if (res.ok) {
        setConfig(data.data.config);
        showMsg('success', config ? 'Config updated' : 'Config created');
      } else {
        showMsg('error', data.error || 'Failed to save config');
      }
    } catch { showMsg('error', 'Network error'); }
    finally { setSaving(false); }
  };

  const deleteConfig = async () => {
    if (!confirm('Delete this config and all assignments?')) return;
    try {
      const res = await fetch('/api/admin/course-slots', { method: 'DELETE' });
      if (res.ok) {
        setConfig(null);
        setValidationResult(null);
        showMsg('success', 'Config deleted');
      } else {
        showMsg('error', 'Failed to delete');
      }
    } catch { showMsg('error', 'Network error'); }
  };

  const assignCourse = async (courseId: string, slotNumber: number) => {
    try {
      const res = await fetch('/api/admin/course-slots/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, slotNumber }),
      });
      const data = await res.json();
      if (res.ok) {
        await fetchData();
        setSearchTerms(prev => ({ ...prev, [slotNumber]: '' }));
      } else {
        showMsg('error', data.error || 'Failed to assign');
      }
    } catch { showMsg('error', 'Network error'); }
  };

  const removeCourse = async (courseId: string) => {
    try {
      const res = await fetch('/api/admin/course-slots/assign', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId }),
      });
      if (res.ok) {
        await fetchData();
      } else {
        showMsg('error', 'Failed to remove');
      }
    } catch { showMsg('error', 'Network error'); }
  };

  const moveCourse = async (courseId: string, newSlot: number) => {
    try {
      const res = await fetch('/api/admin/course-slots/assign', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, slotNumber: newSlot }),
      });
      if (res.ok) { await fetchData(); }
      else { showMsg('error', 'Failed to move course'); }
    } catch { showMsg('error', 'Network error'); }
  };

  const validateAssignments = async () => {
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await fetch('/api/admin/course-slots/validate', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setValidationResult(data.data);
      } else {
        showMsg('error', data.error || 'Validation request failed');
      }
    } catch { showMsg('error', 'Network error'); }
    finally { setValidating(false); }
  };

  // Derived data
  const assignedCourseIds = new Set(config?.assignments.map(a => a.courseId) || []);
  const unassignedCourses = allCourses.filter(c => !assignedCourseIds.has(c.id));

  const getSlotCourses = (slotNum: number): Assignment[] =>
    config?.assignments.filter(a => a.slotNumber === slotNum) || [];

  const getFilteredUnassigned = (slotNum: number) => {
    const term = (searchTerms[slotNum] || '').toLowerCase();
    if (!term) return unassignedCourses.slice(0, 10);
    return unassignedCourses.filter(c =>
      c.courseCode.toLowerCase().includes(term) || c.courseName.toLowerCase().includes(term)
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-800">Course Slot Configuration</h1>
        {config && (
          <span className="bg-green-100 text-green-700 text-xs font-medium px-3 py-1 rounded-full">
            Active: {config.name}
          </span>
        )}
      </div>

      {/* Message banner */}
      {message && (
        <div className={`p-3 rounded-lg text-sm font-medium ${message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {message.text}
        </div>
      )}

      {/* Config Section */}
      <div className="bg-white rounded-xl shadow-sm border p-5">
        <h2 className="text-lg font-semibold text-slate-700 mb-4">Slot Configuration</h2>
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Config Name</label>
            <input type="text" value={configName} onChange={e => setConfigName(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm w-52 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Total Slots</label>
            <input type="number" min={1} max={20} value={totalSlots} onChange={e => setTotalSlots(parseInt(e.target.value) || 8)}
              className="border rounded-lg px-3 py-2 text-sm w-24 focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 outline-none" />
          </div>
          <button onClick={createOrUpdateConfig} disabled={saving}
            className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 transition">
            {saving ? 'Saving...' : config ? 'Update Config' : 'Create Config'}
          </button>
          {config && (
            <button onClick={deleteConfig}
              className="bg-red-50 text-red-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-100 border border-red-200 transition">
              Delete Config
            </button>
          )}
        </div>
        {config && (
          <p className="text-xs text-slate-500 mt-3">
            {config.assignments.length} of {allCourses.length} courses assigned across {config.totalSlots} slots
            ({unassignedCourses.length} unassigned)
          </p>
        )}
      </div>

      {/* Only show slots if config exists */}
      {config && (
        <>
          {/* Unassigned Courses */}
          {unassignedCourses.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <h3 className="text-sm font-semibold text-amber-800 mb-2">
                ⚠ Unassigned Courses ({unassignedCourses.length})
              </h3>
              <div className="flex flex-wrap gap-2">
                {unassignedCourses.map(c => (
                  <span key={c.id} className="bg-white border border-amber-300 text-xs px-2 py-1 rounded-md text-amber-800">
                    {c.courseCode} — {c.courseName}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Slot Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: config.totalSlots }, (_, i) => i + 1).map(slotNum => {
              const slotCourses = getSlotCourses(slotNum);
              const filtered = getFilteredUnassigned(slotNum);
              return (
                <div key={slotNum} className="bg-white rounded-xl shadow-sm border">
                  <div className="bg-indigo-50 px-4 py-3 rounded-t-xl border-b flex items-center justify-between">
                    <h3 className="font-semibold text-indigo-800">Slot-{slotNum}</h3>
                    <span className="text-xs text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded-full">
                      {slotCourses.length} course{slotCourses.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="p-4 space-y-3">
                    {/* Assigned courses */}
                    {slotCourses.length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No courses assigned</p>
                    ) : (
                      <div className="space-y-1.5">
                        {slotCourses.map(a => (
                          <div key={a.id} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2 group">
                            <div className="text-sm">
                              <span className="font-mono font-medium text-slate-700">{a.course.courseCode}</span>
                              <span className="text-slate-500 ml-2">{a.course.courseName}</span>
                              <span className="text-xs text-slate-400 ml-2">({a.course.lectures}-{a.course.tutorials}-{a.course.labs}-{a.course.credits})</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                              {/* Move dropdown */}
                              <select
                                className="text-xs border rounded px-1 py-0.5"
                                value={slotNum}
                                onChange={e => moveCourse(a.courseId, parseInt(e.target.value))}
                              >
                                {Array.from({ length: config.totalSlots }, (_, i) => i + 1).map(s => (
                                  <option key={s} value={s}>Slot-{s}</option>
                                ))}
                              </select>
                              <button onClick={() => removeCourse(a.courseId)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 rounded p-1 text-xs" title="Remove">
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add course */}
                    {unassignedCourses.length > 0 && (
                      <div className="pt-2 border-t">
                        <input
                          type="text"
                          placeholder="Search & add course..."
                          value={searchTerms[slotNum] || ''}
                          onChange={e => setSearchTerms(prev => ({ ...prev, [slotNum]: e.target.value }))}
                          className="w-full border rounded-lg px-3 py-1.5 text-xs focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none"
                        />
                        {(searchTerms[slotNum] || '').length > 0 && filtered.length > 0 && (
                          <div className="mt-1 max-h-32 overflow-y-auto border rounded-lg divide-y">
                            {filtered.map(c => (
                              <button key={c.id} onClick={() => assignCourse(c.id, slotNum)}
                                className="w-full text-left px-3 py-1.5 text-xs hover:bg-indigo-50 transition">
                                <span className="font-mono font-medium">{c.courseCode}</span>
                                <span className="text-slate-500 ml-2">{c.courseName}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {(searchTerms[slotNum] || '').length > 0 && filtered.length === 0 && (
                          <p className="text-xs text-slate-400 mt-1">No matching unassigned courses</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Validation Section */}
          <div className="bg-white rounded-xl shadow-sm border p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-700">Validate Slot Assignments</h2>
              <button onClick={validateAssignments} disabled={validating}
                className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 transition">
                {validating ? 'Validating...' : 'Validate Assignments'}
              </button>
            </div>

            {validationResult && (
              <div className="space-y-3">
                {validationResult.valid ? (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-800 text-sm font-medium">
                    ✅ All slot assignments are valid! No conflicts detected.
                  </div>
                ) : (
                  <>
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-700 text-sm font-medium">
                      ❌ Found {validationResult.errors.length} conflict{validationResult.errors.length !== 1 ? 's' : ''}
                    </div>
                    <div className="space-y-2">
                      {validationResult.errors.map((err, i) => (
                        <div key={i} className="border border-red-200 rounded-lg p-3 bg-red-50/50">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`text-xs font-bold px-2 py-0.5 rounded ${err.rule === 'Faculty' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}`}>
                              Rule {err.rule}
                            </span>
                            <span className="text-xs text-slate-500">Slot-{err.slotNumber}</span>
                          </div>
                          <p className="text-sm text-red-800">{err.message}</p>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
