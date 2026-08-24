"use client";

import { useTransition } from "react";
import { approveCourseRequestAction, rejectCourseRequestAction } from "./actions";

export default function RequestActions({ id }: { id: number }) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex gap-2 justify-end">
      <button
        disabled={pending}
        onClick={() => startTransition(() => approveCourseRequestAction(id))}
        className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer disabled:opacity-50"
      >
        Approve
      </button>
      <button
        disabled={pending}
        onClick={() => {
          const reason = prompt("Reason for rejection (optional):") ?? "";
          startTransition(() => rejectCourseRequestAction(id, reason));
        }}
        className="text-xs font-semibold text-red-700 hover:text-red-900 cursor-pointer disabled:opacity-50"
      >
        Reject
      </button>
    </div>
  );
}
