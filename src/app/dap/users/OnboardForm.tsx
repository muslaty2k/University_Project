"use client";

import { useActionState } from "react";
import { onboardUserAction, type OnboardState } from "./actions";

const initialState: OnboardState = {};

export default function OnboardForm({ faculties }: { faculties: { id: number; name: string }[] }) {
  const [state, formAction, pending] = useActionState(onboardUserAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && (
        <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">
          {state.success} Temporary password: <span className="font-mono font-bold">{state.generatedPassword}</span> — share this with them securely; they will be asked to change it on first login.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Full name</label>
          <input name="name" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
          <input name="email" type="email" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Role</label>
          <select name="role" required className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">Select role…</option>
            <option value="SUB_DEAN">Sub-Dean (Faculty)</option>
            <option value="MONITORING">Monitoring Team</option>
            <option value="ACADEMIC_PLANNING">Academic Planning Staff</option>
            <option value="REGISTRAR">Registrar</option>
            <option value="VC">Vice-Chancellor</option>
            <option value="DVC">Deputy Vice-Chancellor</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Faculty (Sub-Dean only)</label>
          <select name="faculty_id" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
            <option value="">—</option>
            {faculties.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Onboarding…" : "Onboard Staff Member"}
      </button>
    </form>
  );
}
