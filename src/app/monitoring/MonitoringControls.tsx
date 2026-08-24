"use client";

import { useTransition } from "react";
import { markInvigilatorStatusAction, updateQuestionPaperStatusAction, updateExamStatusAction } from "./actions";

const EXAM_STATUSES = ["scheduled", "ongoing", "completed", "delayed", "incident", "cancelled"];
const PAPER_STATUSES = ["pending", "submitted", "verified", "printed", "delivered", "received"];
const INVIG_STATUSES = ["assigned", "confirmed", "present", "absent"];

export function ExamStatusControl({ examId, status, editable }: { examId: number; status: string; editable: boolean }) {
  const [pending, startTransition] = useTransition();
  if (!editable) return <span className="badge bg-slate-100 text-slate-600">{status.toUpperCase()}</span>;
  return (
    <select
      aria-label="exam-status"
      defaultValue={status}
      disabled={pending}
      onChange={(e) => startTransition(() => updateExamStatusAction(examId, e.target.value))}
      className="text-xs rounded border border-slate-300 px-1.5 py-1"
    >
      {EXAM_STATUSES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
    </select>
  );
}

export function PaperStatusControl({ examId, status, editable }: { examId: number; status: string; editable: boolean }) {
  const [pending, startTransition] = useTransition();
  if (!editable) return <span className="badge bg-slate-100 text-slate-600">{status.toUpperCase()}</span>;
  return (
    <select
      aria-label="paper-status"
      defaultValue={status}
      disabled={pending}
      onChange={(e) => startTransition(() => updateQuestionPaperStatusAction(examId, e.target.value))}
      className="text-xs rounded border border-slate-300 px-1.5 py-1"
    >
      {PAPER_STATUSES.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}
    </select>
  );
}

export function InvigilatorControl({ id, name, status, editable }: { id: number; name: string; status: string; editable: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span>{name}</span>
      {editable ? (
        <select
          aria-label="invigilator-status"
          defaultValue={status}
          disabled={pending}
          onChange={(e) => startTransition(() => markInvigilatorStatusAction(id, e.target.value))}
          className="rounded border border-slate-300 px-1 py-0.5"
        >
          {INVIG_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      ) : (
        <span className="badge bg-slate-100 text-slate-600">{status}</span>
      )}
    </div>
  );
}
