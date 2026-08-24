"use client";

import { useActionState } from "react";
import { createPeriodAction, type PeriodState } from "./actions";

const initialState: PeriodState = {};

export default function PeriodForm() {
  const [state, formAction, pending] = useActionState(createPeriodAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Academic Session</label>
          <input name="session" placeholder="2025/2026" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Semester</label>
          <select name="semester" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="Harmattan">Harmattan</option>
            <option value="Rain">Rain</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
          <input name="start_date" type="date" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
          <input name="end_date" type="date" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600">
        <input type="checkbox" name="include_saturday" /> Include Saturdays as examination days
      </label>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Creating…" : "Create Examination Period"}
      </button>
    </form>
  );
}
