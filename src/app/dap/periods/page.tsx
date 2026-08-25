import { all, get } from "@/lib/db";
import { Card, PageHeader, StatusBadge } from "@/components/ui";
import PeriodForm from "./PeriodForm";
import PublishButton from "./PublishButton";
import { addTimeSlotAction, toggleSlotActiveAction } from "./actions";

export default async function PeriodsPage() {
  const periods = all<{
    id: number;
    session: string;
    semester: string;
    start_date: string;
    end_date: string;
    status: string;
  }>("SELECT * FROM exam_periods ORDER BY start_date DESC");

  return (
    <div>
      <PageHeader title="Dates & Examination Periods" subtitle="Only the Director, Academic Planning sets the date period and time slots that Sub-Deans schedule within." />

      <Card className="p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-3">Create Examination Period</h2>
        <PeriodForm />
      </Card>

      {periods.map((p) => {
        const days = all<{ id: number; day_number: number; exam_date: string; weekday: string }>(
          "SELECT id, day_number, exam_date, weekday FROM exam_days WHERE period_id = ? ORDER BY day_number",
          [p.id]
        );
        const slots = all<{ id: number; name: string; start_time: string; end_time: string; blocked_on_friday: number; active: number }>(
          "SELECT * FROM time_slots WHERE period_id = ? ORDER BY sort_order",
          [p.id]
        );
        const venueCritical =
          get<{ c: number }>(
            `SELECT COUNT(*) c FROM exams e
             LEFT JOIN (SELECT exam_id, SUM(capacity_allocated) alloc FROM exam_venues GROUP BY exam_id) ev ON ev.exam_id = e.id
             WHERE e.period_id = ? AND e.status != 'cancelled' AND COALESCE(ev.alloc,0) < e.expected_population`,
            [p.id]
          )?.c ?? 0;
        const studentConflictCount =
          get<{ c: number }>(
            `SELECT COUNT(*) c FROM (
               SELECT e1.id
               FROM exams e1
               JOIN exams e2 ON e2.exam_day_id = e1.exam_day_id AND e2.time_slot_id = e1.time_slot_id
                 AND e2.period_id = e1.period_id AND e2.id > e1.id AND e2.status != 'cancelled'
               JOIN course_registrations cr1 ON cr1.course_id = e1.course_id
               JOIN course_registrations cr2 ON cr2.course_id = e2.course_id AND cr2.student_id = cr1.student_id
               WHERE e1.period_id = ? AND e1.status != 'cancelled'
               GROUP BY e1.id, e2.id
             )`,
            [p.id]
          )?.c ?? 0;
        const critical = venueCritical + studentConflictCount;
        const warnings =
          get<{ c: number }>(
            `SELECT COUNT(*) c FROM exams e
             WHERE e.period_id = ? AND e.status != 'cancelled'
               AND NOT EXISTS (SELECT 1 FROM exam_invigilators ei WHERE ei.exam_id = e.id)`,
            [p.id]
          )?.c ?? 0;

        return (
          <Card key={p.id} className="p-5 mb-6">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div>
                <h3 className="font-semibold text-slate-800">
                  {p.session} — {p.semester} Semester
                </h3>
                <p className="text-xs text-slate-500">{p.start_date} to {p.end_date} · {days.length} examination days</p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={p.status} />
                {p.status === "draft" && <PublishButton periodId={p.id} critical={critical} warnings={warnings} />}
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4 mb-4 text-sm">
              <div className={`rounded-md px-3 py-2 ${venueCritical ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                {venueCritical ? "🔴" : "🟢"} Venue capacity: {venueCritical} critical issue(s)
              </div>
              <div className={`rounded-md px-3 py-2 ${studentConflictCount ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                {studentConflictCount ? "🔴" : "🟢"} Student conflicts: {studentConflictCount} critical issue(s)
              </div>
              <div className={`rounded-md px-3 py-2 ${warnings ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
                {warnings ? "🟡" : "🟢"} Invigilator assignment: {warnings} exam(s) without invigilators
              </div>
            </div>

            <div className="mb-4">
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Examination Days</p>
              <div className="flex flex-wrap gap-2">
                {days.map((d) => (
                  <span key={d.id} className="text-xs rounded-md bg-slate-100 px-2 py-1 text-slate-600">
                    Day {d.day_number}: {d.exam_date} ({d.weekday})
                  </span>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Time Slots</p>
              <table className="w-full text-sm mb-3">
                <thead>
                  <tr className="text-left text-slate-500 border-b border-slate-200">
                    <th className="py-1.5">Name</th>
                    <th className="py-1.5">Start</th>
                    <th className="py-1.5">End</th>
                    <th className="py-1.5">Friday</th>
                    <th className="py-1.5">Status</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {slots.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-1.5">{s.name}</td>
                      <td className="py-1.5">{s.start_time}</td>
                      <td className="py-1.5">{s.end_time}</td>
                      <td className="py-1.5">{s.blocked_on_friday ? "No examination (Jumu'ah)" : "Available"}</td>
                      <td className="py-1.5"><StatusBadge status={s.active ? "confirmed" : "cancelled"} /></td>
                      <td className="py-1.5 text-right">
                        <form action={async () => { "use server"; await toggleSlotActiveAction(s.id); }}>
                          <button className="text-xs font-medium text-slate-600 hover:text-red-600 cursor-pointer">
                            {s.active ? "Deactivate" : "Activate"}
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <form action={addTimeSlotAction} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="period_id" value={p.id} />
                <div>
                  <label className="block text-[11px] text-slate-500">Slot name</label>
                  <input name="name" required placeholder="e.g. Night" className="rounded-md border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Start</label>
                  <input name="start_time" type="time" required className="rounded-md border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">End</label>
                  <input name="end_time" type="time" required className="rounded-md border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 pb-1.5">
                  <input type="checkbox" name="blocked_on_friday" /> Block on Friday
                </label>
                <button type="submit" className="rounded-md bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 hover:bg-slate-700 cursor-pointer">
                  Add Slot
                </button>
              </form>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
