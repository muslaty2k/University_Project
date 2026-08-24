"use client";

import { useActionState } from "react";
import { requestCourseAction, type RequestState } from "./actions";

const initial: RequestState = {};

export default function RequestForm() {
  const [state, formAction, pending] = useActionState(requestCourseAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <input name="course_code" placeholder="Course Code" required className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="course_title" placeholder="Course Title" required className="rounded-md border border-slate-300 px-3 py-2 text-sm col-span-2" />
        <select name="semester" required className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="Harmattan">Harmattan</option>
          <option value="Rain">Rain</option>
        </select>
        <input name="population" type="number" min={0} placeholder="Expected students" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="credit" type="number" min={0} placeholder="Credit" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="unit" type="number" min={0} placeholder="Unit" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <textarea name="reason" placeholder="Reason this course is not in the master list" rows={2} className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Submitting…" : "Submit for DAP Approval"}
      </button>
    </form>
  );
}
