"use client";

import { useSearchParams } from "next/navigation";

interface Option {
  id: number;
  label: string;
}

export default function Selectors({
  periods,
  courses,
  days,
  slots,
}: {
  periods: Option[];
  courses: Option[];
  days: Option[];
  slots: Option[];
}) {
  const params = useSearchParams();

  // Full navigations (not router.push) so every selection is guaranteed a
  // fresh server render of the venue-availability computation below —
  // this page's whole point is showing live, un-cached availability.
  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "period") { next.delete("course"); next.delete("day"); next.delete("slot"); }
    if (key === "course") { next.delete("day"); next.delete("slot"); }
    if (key === "day") { next.delete("slot"); }
    window.location.href = `/subdean/schedule?${next.toString()}`;
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Examination Period</label>
        <select defaultValue={params.get("period") ?? ""} onChange={(e) => update("period", e.target.value)} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="">Select…</option>
          {periods.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Course</label>
        <select defaultValue={params.get("course") ?? ""} onChange={(e) => update("course", e.target.value)} disabled={!courses.length} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50">
          <option value="">Select…</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Examination Day</label>
        <select defaultValue={params.get("day") ?? ""} onChange={(e) => update("day", e.target.value)} disabled={!days.length} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50">
          <option value="">Select…</option>
          {days.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Time Slot</label>
        <select defaultValue={params.get("slot") ?? ""} onChange={(e) => update("slot", e.target.value)} disabled={!slots.length} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50">
          <option value="">Select…</option>
          {slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>
    </div>
  );
}
