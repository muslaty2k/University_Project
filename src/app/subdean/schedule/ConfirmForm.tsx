"use client";

import { useActionState } from "react";
import { scheduleExamAction, type ScheduleState } from "./actions";

const initial: ScheduleState = {};

export default function ConfirmForm({
  courseId,
  periodId,
  examDayId,
  timeSlotId,
  expectedPopulation,
  venuePlan,
}: {
  courseId: number;
  periodId: number;
  examDayId: number;
  timeSlotId: number;
  expectedPopulation: number;
  venuePlan: { venueId: number; capacityAllocated: number }[];
}) {
  const [state, formAction, pending] = useActionState(scheduleExamAction, initial);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name="period_id" value={periodId} />
      <input type="hidden" name="exam_day_id" value={examDayId} />
      <input type="hidden" name="time_slot_id" value={timeSlotId} />
      <input type="hidden" name="expected_population" value={expectedPopulation} />
      <input type="hidden" name="venues_json" value={JSON.stringify(venuePlan)} />
      {state?.error && <p className="rounded-md bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{state.error}</p>}
      {state?.success && <p className="rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2">{state.success}</p>}
      <button type="submit" disabled={pending} className="rounded-md bg-emerald-600 text-white text-sm font-semibold px-4 py-2 hover:bg-emerald-700 disabled:opacity-60 cursor-pointer">
        {pending ? "Scheduling…" : "Apply Recommendation & Schedule Examination"}
      </button>
    </form>
  );
}
