import { all, get } from "@/lib/db";
import { Card, KpiCard, PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import { guardRole } from "@/lib/guard";

export default async function SubDeanDashboard() {
  const user = await guardRole("SUB_DEAN");
  const facultyId = user.facultyId!;

  const facultyName = get<{ name: string }>("SELECT name FROM faculties WHERE id = ?", [facultyId])?.name ?? "";

  const counts = {
    venues: get<{ c: number }>("SELECT COUNT(*) c FROM venue_allocations WHERE faculty_id = ?", [facultyId])?.c ?? 0,
    exams: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE faculty_id = ?", [facultyId])?.c ?? 0,
    completed: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE faculty_id = ? AND status='completed'", [facultyId])?.c ?? 0,
    pendingPapers: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE faculty_id = ? AND question_paper_status='pending'", [facultyId])?.c ?? 0,
    courses: get<{ c: number }>("SELECT COUNT(*) c FROM courses WHERE faculty_id = ?", [facultyId])?.c ?? 0,
    unscheduled:
      get<{ c: number }>(
        `SELECT COUNT(*) c FROM courses c WHERE c.faculty_id = ? AND NOT EXISTS (SELECT 1 FROM exams e WHERE e.course_id = c.id)`,
        [facultyId]
      )?.c ?? 0,
  };

  const upcoming = all(
    `SELECT c.course_code, c.course_title, d.exam_date, ts.name as slot_name, e.status
     FROM exams e JOIN courses c ON c.id = e.course_id JOIN exam_days d ON d.id = e.exam_day_id JOIN time_slots ts ON ts.id = e.time_slot_id
     WHERE e.faculty_id = ? ORDER BY d.exam_date, ts.sort_order LIMIT 10`,
    [facultyId]
  );

  const myVenues = all(
    `SELECT v.name, v.code, va.capacity_allocated, ep.session, ep.semester
     FROM venue_allocations va JOIN venues v ON v.id = va.venue_id JOIN exam_periods ep ON ep.id = va.period_id
     WHERE va.faculty_id = ?`,
    [facultyId]
  );

  return (
    <div>
      <PageHeader title={`${facultyName} — Sub-Dean Dashboard`} subtitle="Your faculty's examination scheduling workspace." />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Venues Allocated" value={counts.venues} />
        <KpiCard label="Examinations Scheduled" value={counts.exams} tone="blue" />
        <KpiCard label="Completed" value={counts.completed} tone="green" />
        <KpiCard label="Question Papers Pending" value={counts.pendingPapers} tone={counts.pendingPapers ? "amber" : "green"} />
        <KpiCard label="Faculty Courses" value={counts.courses} />
        <KpiCard label="Courses Not Yet Scheduled" value={counts.unscheduled} tone={counts.unscheduled ? "amber" : "green"} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Your Locked Venues</h2>
          {myVenues.length === 0 ? (
            <EmptyState message="No venues have been allocated to your faculty yet. Contact the Director, Academic Planning." />
          ) : (
            <ul className="space-y-2 text-sm">
              {myVenues.map((v: any, i: number) => (
                <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>🔒 {v.name} ({v.code})</span>
                  <span className="text-slate-500">{v.capacity_allocated} seats · {v.session} {v.semester}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Upcoming Examinations</h2>
          {upcoming.length === 0 ? (
            <EmptyState message="No examinations scheduled yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {upcoming.map((e: any, i: number) => (
                <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>{e.course_code} — {e.course_title}</span>
                  <span className="text-slate-500 flex items-center gap-2">{e.exam_date} · {e.slot_name} <StatusBadge status={e.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
