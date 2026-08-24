"use client";

import { useActionState } from "react";
import { releaseVenueSlotAction, type ReleaseState } from "./actions";

const initial: ReleaseState = {};

export default function ReleaseForm({
  allocations,
  days,
  slots,
}: {
  allocations: { id: number; label: string }[];
  days: { id: number; label: string }[];
  slots: { id: number; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(releaseVenueSlotAction, initial);

  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Venue Allocation</label>
          <select name="venue_allocation_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {allocations.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Day</label>
          <select name="exam_day_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {days.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Time Slot</label>
          <select name="time_slot_id" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select…</option>
            {slots.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Note (optional)</label>
          <input name="note" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Releasing…" : "Release Space to Sharing Faculty"}
      </button>
    </form>
  );
}
