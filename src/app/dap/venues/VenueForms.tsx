"use client";

import { useActionState } from "react";
import { createVenueAction, allocateVenueAction, type VenueState } from "./actions";

const initial: VenueState = {};

export function CreateVenueForm() {
  const [state, formAction, pending] = useActionState(createVenueAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Venue Name</label>
          <input name="name" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Venue Code</label>
          <input name="code" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Building</label>
          <input name="building" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Maximum Capacity</label>
          <input name="capacity" type="number" min={1} required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Creating…" : "Create Venue"}
      </button>
    </form>
  );
}

export function AllocateVenueForm({
  venues,
  faculties,
  periods,
}: {
  venues: { id: number; name: string; capacity: number }[];
  faculties: { id: number; name: string }[];
  periods: { id: number; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(allocateVenueAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Venue</label>
          <select name="venue_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>{v.name} (cap {v.capacity})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Faculty (Sub-Dean)</label>
          <select name="faculty_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Examination Period</label>
          <select name="period_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Capacity to Allocate</label>
          <input name="capacity_allocated" type="number" min={1} required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Allocating…" : "Allocate & Lock Venue to Faculty"}
      </button>
    </form>
  );
}
