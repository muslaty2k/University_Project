import { all, get } from "@/lib/db";
import { Card, KpiCard, PageHeader, StatusBadge, EmptyState } from "@/components/ui";

export default async function DapDashboard() {
  const counts = {
    faculties: get<{ c: number }>("SELECT COUNT(*) c FROM faculties")?.c ?? 0,
    departments: get<{ c: number }>("SELECT COUNT(*) c FROM departments")?.c ?? 0,
    courses: get<{ c: number }>("SELECT COUNT(*) c FROM courses")?.c ?? 0,
    venues: get<{ c: number }>("SELECT COUNT(*) c FROM venues")?.c ?? 0,
    exams: get<{ c: number }>("SELECT COUNT(*) c FROM exams")?.c ?? 0,
    completed: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE status='completed'")?.c ?? 0,
    pending: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE status IN ('scheduled','delayed')")?.c ?? 0,
    pendingPapers: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE question_paper_status='pending'")?.c ?? 0,
    submittedPapers: get<{ c: number }>("SELECT COUNT(*) c FROM exams WHERE question_paper_status NOT IN ('pending')")?.c ?? 0,
    pendingApprovals: get<{ c: number }>("SELECT COUNT(*) c FROM course_requests WHERE status='pending'")?.c ?? 0,
    openIncidents: get<{ c: number }>("SELECT COUNT(*) c FROM exam_incidents WHERE status='open'")?.c ?? 0,
  };

  // Student conflict: a student cannot sit two examinations at the same day + time
  // slot. Every pair of already-scheduled exams sharing a registered student is a
  // critical conflict that must be shown, never hidden.
  const studentConflicts = all<{ course1: string; course2: string; exam_date: string; slot_name: string; student_count: number }>(
    `SELECT c1.course_code as course1, c2.course_code as course2, d.exam_date, ts.name as slot_name, COUNT(DISTINCT cr1.student_id) as student_count
     FROM exams e1
     JOIN exams e2 ON e2.exam_day_id = e1.exam_day_id AND e2.time_slot_id = e1.time_slot_id
       AND e2.period_id = e1.period_id AND e2.id > e1.id AND e2.status != 'cancelled'
     JOIN courses c1 ON c1.id = e1.course_id
     JOIN courses c2 ON c2.id = e2.course_id
     JOIN exam_days d ON d.id = e1.exam_day_id
     JOIN time_slots ts ON ts.id = e1.time_slot_id
     JOIN course_registrations cr1 ON cr1.course_id = e1.course_id
     JOIN course_registrations cr2 ON cr2.course_id = e2.course_id AND cr2.student_id = cr1.student_id
     WHERE e1.status != 'cancelled'
     GROUP BY e1.id, e2.id`
  );

  const venueCapacity = get<{ total: number }>("SELECT COALESCE(SUM(capacity),0) total FROM venues")?.total ?? 0;
  const allocatedCapacity =
    get<{ total: number }>("SELECT COALESCE(SUM(capacity_allocated),0) total FROM venue_allocations")?.total ?? 0;

  // Venue capacity problems: exams whose allocated venue capacity is below expected population
  const venueProblems = all<{ id: number; course_code: string; expected_population: number; allocated: number }>(
    `SELECT e.id, c.course_code, e.expected_population, COALESCE(SUM(ev.capacity_allocated),0) as allocated
     FROM exams e JOIN courses c ON c.id = e.course_id
     LEFT JOIN exam_venues ev ON ev.exam_id = e.id
     WHERE e.status != 'cancelled'
     GROUP BY e.id HAVING allocated < e.expected_population`
  );

  const today = new Date().toISOString().slice(0, 10);
  const todaysExams = all(
    `SELECT c.course_code, c.course_title, f.code as faculty_code, d.exam_date, ts.name as slot_name, ts.start_time, ts.end_time, e.status
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN faculties f ON f.id = e.faculty_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     WHERE d.exam_date = ? ORDER BY ts.sort_order`,
    [today]
  );

  const upcomingExams = all(
    `SELECT c.course_code, c.course_title, f.code as faculty_code, d.exam_date, ts.name as slot_name
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN faculties f ON f.id = e.faculty_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     WHERE d.exam_date > ? AND e.status='scheduled' ORDER BY d.exam_date, ts.sort_order LIMIT 8`,
    [today]
  );

  const recentChanges = all<{ action: string; entity: string; entity_id: string; created_at: string; name: string | null }>(
    `SELECT a.action, a.entity, a.entity_id, a.created_at, u.name
     FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 8`
  );

  const facultiesByFaculty = all<{ code: string; name: string; venues: number; exams: number }>(
    `SELECT f.code, f.name,
      (SELECT COUNT(*) FROM venue_allocations va WHERE va.faculty_id = f.id) as venues,
      (SELECT COUNT(*) FROM exams e WHERE e.faculty_id = f.id) as exams
     FROM faculties f ORDER BY f.name`
  );

  return (
    <div>
      <PageHeader
        title="Director, Academic Planning — Overview"
        subtitle="Single source of truth for the university examination timetable."
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard label="Faculties" value={counts.faculties} />
        <KpiCard label="Departments" value={counts.departments} />
        <KpiCard label="Courses" value={counts.courses} />
        <KpiCard label="Venues" value={counts.venues} />
        <KpiCard label="Examinations Scheduled" value={counts.exams} tone="blue" />
        <KpiCard label="Completed" value={counts.completed} tone="green" />
        <KpiCard label="Pending" value={counts.pending} tone="amber" />
        <KpiCard label="Venue Capacity Problems" value={venueProblems.length} tone={venueProblems.length ? "red" : "green"} />
        <KpiCard label="Student Conflicts" value={studentConflicts.length} tone={studentConflicts.length ? "red" : "green"} />
        <KpiCard label="Open Incidents" value={counts.openIncidents} tone={counts.openIncidents ? "red" : "green"} />
        <KpiCard label="Question Papers Pending" value={counts.pendingPapers} tone={counts.pendingPapers ? "amber" : "green"} />
        <KpiCard label="Question Papers Submitted+" value={counts.submittedPapers} tone="green" />
        <KpiCard label="Pending Course Approvals" value={counts.pendingApprovals} tone={counts.pendingApprovals ? "amber" : "green"} />
        <KpiCard label="Total Venue Capacity" value={`${allocatedCapacity} / ${venueCapacity}`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Today&apos;s Examinations ({today})</h2>
          {todaysExams.length === 0 ? (
            <EmptyState message="No examinations scheduled today." />
          ) : (
            <ul className="space-y-2">
              {todaysExams.map((e: any, i: number) => (
                <li key={i} className="flex items-center justify-between text-sm border-b border-slate-100 pb-2">
                  <span>
                    <span className="font-medium">{e.course_code}</span> · {e.faculty_code} · {e.slot_name} ({e.start_time}–{e.end_time})
                  </span>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Venue Capacity Problems</h2>
          {venueProblems.length === 0 ? (
            <EmptyState message="No venue capacity problems detected." />
          ) : (
            <ul className="space-y-2">
              {venueProblems.map((v) => (
                <li key={v.id} className="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2">
                  🔴 {v.course_code}: {v.expected_population} students, only {v.allocated} seats allocated — administrative action required.
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Student Conflicts</h2>
          {studentConflicts.length === 0 ? (
            <EmptyState message="No student conflicts detected." />
          ) : (
            <ul className="space-y-2">
              {studentConflicts.map((c, i) => (
                <li key={i} className="text-sm text-red-700 bg-red-50 rounded-md px-3 py-2">
                  🔴 {c.course1} and {c.course2} both fall on {c.exam_date} · {c.slot_name} — {c.student_count} student(s) registered for both. Reschedule one examination.
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Upcoming Examinations</h2>
          {upcomingExams.length === 0 ? (
            <EmptyState message="No upcoming examinations." />
          ) : (
            <ul className="space-y-2 text-sm">
              {upcomingExams.map((e: any, i: number) => (
                <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>{e.course_code} · {e.faculty_code}</span>
                  <span className="text-slate-500">{e.exam_date} · {e.slot_name}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Recent Timetable Changes</h2>
          {recentChanges.length === 0 ? (
            <EmptyState message="No changes recorded yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {recentChanges.map((c, i) => (
                <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>{c.name ?? "System"} — {c.action.replace(/_/g, " ").toLowerCase()} ({c.entity})</span>
                  <span className="text-slate-400 text-xs">{c.created_at}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5 mt-6">
        <h2 className="font-semibold text-slate-800 mb-3">Faculty Snapshot</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2">Faculty</th>
              <th className="py-2">Venues Allocated</th>
              <th className="py-2">Examinations Scheduled</th>
            </tr>
          </thead>
          <tbody>
            {facultiesByFaculty.map((f) => (
              <tr key={f.code} className="border-b border-slate-100">
                <td className="py-2">{f.name}</td>
                <td className="py-2">{f.venues}</td>
                <td className="py-2">{f.exams}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
