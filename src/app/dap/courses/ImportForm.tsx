"use client";

import { useActionState } from "react";
import { importCoursesAction, type ImportState } from "./actions";

const initial: ImportState = {};

export default function ImportForm() {
  const [state, formAction, pending] = useActionState(importCoursesAction, initial);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Academic Session</label>
          <input name="session" placeholder="2025/2026" required className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Excel File (.xlsx)</label>
          <input name="file" type="file" accept=".xlsx,.xls" required className="text-sm" />
        </div>
        <button type="submit" disabled={pending} className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 disabled:opacity-60 cursor-pointer">
          {pending ? "Validating & Importing…" : "Upload & Import"}
        </button>
        <a href="/course-import-template.xlsx" className="text-xs text-blue-600 hover:underline">Download template</a>
      </div>
      <p className="text-xs text-slate-500">
        Expected columns: Faculty, Department, Programme, Course Code, Course Title, Course Credit, Course Unit, Course Status, Semester (Harmattan/Rain), Population.
        Rows are validated before import — duplicate course codes are skipped (never silently overwritten) and invalid rows are reported below.
      </p>

      {state?.summary && (
        <div className="rounded-md border border-slate-200 p-4 space-y-3">
          <div className="flex gap-6 text-sm">
            <span className="text-emerald-700 font-semibold">🟢 New: {state.summary.newRows}</span>
            <span className="text-amber-700 font-semibold">🟡 Duplicates skipped: {state.summary.duplicates}</span>
            <span className="text-red-700 font-semibold">🔴 Invalid: {state.summary.invalid.length}</span>
          </div>
          {state.summary.invalid.length > 0 && (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-1">Row</th>
                  <th className="py-1">Reason</th>
                </tr>
              </thead>
              <tbody>
                {state.summary.invalid.slice(0, 20).map((r, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-1">{r.row}</td>
                    <td className="py-1 text-red-600">{r.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </form>
  );
}
