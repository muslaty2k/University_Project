"use client";

import { useTransition } from "react";
import { publishPeriodAction } from "./actions";

export default function PublishButton({ periodId, critical, warnings }: { periodId: number; critical: number; warnings: number }) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      disabled={critical > 0 || pending}
      onClick={() => {
        if (!confirm(`There are ${critical} critical errors and ${warnings} warnings. Are you sure you want to publish this timetable?`)) return;
        startTransition(() => publishPeriodAction(periodId));
      }}
      className="rounded-md bg-emerald-600 text-white text-xs font-semibold px-3 py-1.5 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      title={critical > 0 ? "Resolve critical errors before publishing" : "Publish timetable"}
    >
      {pending ? "Publishing…" : "Publish Timetable"}
    </button>
  );
}
