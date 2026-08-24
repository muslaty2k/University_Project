"use client";

import { useActionState } from "react";
import { addInvigilatorAction, assignInvigilatorAction, type FormState } from "./actions";

const initial: FormState = {};

export function AddInvigilatorForm() {
  const [state, formAction, pending] = useActionState(addInvigilatorAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-3 gap-3">
        <input name="name" placeholder="Full name" required className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="email" type="email" placeholder="Email (optional)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        <input name="phone" placeholder="Phone (optional)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Adding…" : "Add Invigilator"}
      </button>
    </form>
  );
}

export function AssignInvigilatorForm({
  exams,
  invigilators,
}: {
  exams: { id: number; label: string }[];
  invigilators: { id: number; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(assignInvigilatorAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <div className="grid grid-cols-2 gap-3">
        <select name="exam_id" required className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="">Select examination…</option>
          {exams.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
        </select>
        <select name="invigilator_id" required className="rounded-md border border-slate-300 px-3 py-2 text-sm">
          <option value="">Select invigilator…</option>
          {invigilators.map((i) => <option key={i.id} value={i.id}>{i.label}</option>)}
        </select>
      </div>
      <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
        {pending ? "Assigning…" : "Assign Invigilator"}
      </button>
    </form>
  );
}
