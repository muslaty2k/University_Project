import { all, get } from "@/lib/db";
import { Card, PageHeader, EmptyState, StatusBadge } from "@/components/ui";
import { guardRole } from "@/lib/guard";
import { listAvailableVenues, planVenueAllocation, findStudentConflicts } from "@/lib/scheduling";
import Selectors from "./Selectors";
import ConfirmForm from "./ConfirmForm";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; course?: string; day?: string; slot?: string; scheduled?: string; count?: string; venues?: string }>;
}) {
  const user = await guardRole("SUB_DEAN");
  const facultyId = user.facultyId!;
  const sp = await searchParams;

  const periods = all<{ id: number; session: string; semester: string }>(
    `SELECT DISTINCT ep.id, ep.session, ep.semester FROM exam_periods ep
     JOIN venue_allocations va ON va.period_id = ep.id WHERE va.faculty_id = ? ORDER BY ep.start_date DESC`,
    [facultyId]
  );

  const periodId = sp.period ? Number(sp.period) : undefined;
  const selectedPeriod = periodId ? periods.find((p) => p.id === periodId) : undefined;

  const courses = selectedPeriod
    ? all<{ id: number; course_code: string; course_title: string; population: number }>(
        `SELECT c.id, c.course_code, c.course_title, c.population FROM courses c
         WHERE c.faculty_id = ? AND c.semester = ?
           AND NOT EXISTS (SELECT 1 FROM exams e WHERE e.course_id = c.id AND e.period_id = ? AND e.status != 'cancelled')
         ORDER BY c.course_code`,
        [facultyId, selectedPeriod.semester, periodId]
      )
    : [];

  const courseId = sp.course ? Number(sp.course) : undefined;
  const selectedCourse = courseId ? courses.find((c) => c.id === courseId) : undefined;

  const days = periodId
    ? all<{ id: number; exam_date: string; weekday: string; day_number: number }>(
        "SELECT id, exam_date, weekday, day_number FROM exam_days WHERE period_id = ? ORDER BY day_number",
        [periodId]
      )
    : [];
  const dayId = sp.day ? Number(sp.day) : undefined;
  const selectedDay = dayId ? days.find((d) => d.id === dayId) : undefined;

  const allSlots = periodId
    ? all<{ id: number; name: string; start_time: string; end_time: string; blocked_on_friday: number }>(
        "SELECT id, name, start_time, end_time, blocked_on_friday FROM time_slots WHERE period_id = ? AND active = 1 ORDER BY sort_order",
        [periodId]
      )
    : [];
  const availableSlots = selectedDay ? allSlots.filter((s) => !(selectedDay.weekday === "Friday" && s.blocked_on_friday)) : allSlots;
  const slotId = sp.slot ? Number(sp.slot) : undefined;

  let plan: ReturnType<typeof planVenueAllocation> | null = null;
  let venueOptions: ReturnType<typeof listAvailableVenues> = [];
  let studentConflicts: ReturnType<typeof findStudentConflicts> = [];
  if (periodId && dayId && slotId && selectedCourse) {
    venueOptions = listAvailableVenues(facultyId, periodId, dayId, slotId);
    plan = planVenueAllocation(selectedCourse.population, venueOptions);
    studentConflicts = findStudentConflicts(selectedCourse.id, periodId, dayId, slotId);
  }

  const alreadyScheduled = periodId
    ? all(
        `SELECT c.course_code, c.course_title, d.exam_date, ts.name as slot_name, e.status
         FROM exams e JOIN courses c ON c.id = e.course_id JOIN exam_days d ON d.id = e.exam_day_id JOIN time_slots ts ON ts.id = e.time_slot_id
         WHERE e.faculty_id = ? AND e.period_id = ? ORDER BY d.exam_date, ts.sort_order`,
        [facultyId, periodId]
      )
    : [];

  return (
    <div>
      <PageHeader title="Schedule Examinations" subtitle="Pick a course, day and time slot. The system recommends the venue allocation automatically from your locked spaces." />

      {sp.scheduled && (
        <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-4 py-3 mb-6">
          🟢 <strong>{sp.scheduled}</strong> scheduled successfully. {sp.count} student(s) allocated across {sp.venues} venue(s).
        </p>
      )}

      <Card className="p-5 mb-6">
        {periods.length === 0 ? (
          <EmptyState message="No venues have been allocated to your faculty for any examination period yet." />
        ) : (
          <Selectors
            periods={periods.map((p) => ({ id: p.id, label: `${p.session} — ${p.semester}` }))}
            courses={courses.map((c) => ({ id: c.id, label: `${c.course_code} — ${c.course_title} (${c.population} students)` }))}
            days={days.map((d) => ({ id: d.id, label: `Day ${d.day_number}: ${d.exam_date} (${d.weekday})` }))}
            slots={availableSlots.map((s) => ({ id: s.id, label: `${s.name} (${s.start_time}–${s.end_time})` }))}
          />
        )}
      </Card>

      {selectedCourse && plan && (
        <Card className="p-5 mb-6">
          <h2 className="font-semibold text-slate-800 mb-3">
            Smart Venue Recommendation for {selectedCourse.course_code} ({selectedCourse.population} students)
          </h2>
          {venueOptions.length === 0 ? (
            <p className="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2">
              🔴 No venue is available to your faculty at this day and time slot. Ask the Director, Academic Planning to allocate a venue, or choose a different slot.
            </p>
          ) : (
            <>
              <table className="w-full text-sm mb-3">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="py-1.5">Venue</th>
                    <th className="py-1.5">Source</th>
                    <th className="py-1.5">Seats Allocated</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.plan.map((p) => (
                    <tr key={p.venueId} className="border-b border-slate-100">
                      <td className="py-1.5">{p.venueName} ({p.venueCode})</td>
                      <td className="py-1.5 text-slate-500">
                        {venueOptions.find((v) => v.venueId === p.venueId)?.source === "released" ? "Released by another faculty" : "Your allocation"}
                      </td>
                      <td className="py-1.5">{p.capacityAllocated}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {plan.ok ? (
                <p className="text-sm text-emerald-700 bg-emerald-50 rounded-md px-3 py-2 mb-3">
                  🟢 {plan.totalAllocated} students successfully allocated across {plan.plan.length} venue(s).
                </p>
              ) : (
                <p className="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2 mb-3">
                  🔴 VENUE CAPACITY EXCEEDED — ADMINISTRATIVE ACTION REQUIRED. Short by {plan.shortfall} seat(s).
                </p>
              )}

              {studentConflicts.length > 0 && (
                <div className="rounded-md bg-red-50 border border-red-200 px-3 py-2 mb-3">
                  <p className="text-sm font-semibold text-red-700 mb-1">🔴 CONFLICT DETECTED — Reschedule required</p>
                  <p className="text-xs text-red-700 mb-2">
                    Students registered for {selectedCourse.course_code} are also registered for the following
                    examination(s) already scheduled at the same date and time:
                  </p>
                  <ul className="text-xs text-red-700 space-y-1">
                    {studentConflicts.map((c, i) => (
                      <li key={i}>
                        <strong>{c.courseCode}</strong> — {c.courseTitle} · {c.examDate} · {c.slotName} ({c.studentCount} student(s) affected)
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.ok && studentConflicts.length === 0 && (
                <ConfirmForm
                  courseId={selectedCourse.id}
                  periodId={periodId!}
                  examDayId={dayId!}
                  timeSlotId={slotId!}
                  expectedPopulation={selectedCourse.population}
                  venuePlan={plan.plan.map((p) => ({ venueId: p.venueId, capacityAllocated: p.capacityAllocated }))}
                />
              )}
            </>
          )}
        </Card>
      )}

      {periodId && (
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Already Scheduled This Period ({alreadyScheduled.length})</h2>
          {alreadyScheduled.length === 0 ? (
            <EmptyState message="Nothing scheduled yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {alreadyScheduled.map((e: any, i: number) => (
                <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>{e.course_code} — {e.course_title}</span>
                  <span className="text-slate-500 flex items-center gap-2">{e.exam_date} · {e.slot_name} <StatusBadge status={e.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
