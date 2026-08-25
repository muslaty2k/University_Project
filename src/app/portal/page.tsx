import { all, get } from "@/lib/db";
import { EmptyState } from "@/components/ui";
import PrintButton from "./PrintButton";

export default async function PortalPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; faculty?: string; date?: string; matric?: string }>;
}) {
  const sp = await searchParams;
  const faculties = all<{ id: number; name: string }>("SELECT id, name FROM faculties ORDER BY name");
  const anyPublished = all<{ c: number }>("SELECT COUNT(*) c FROM exam_periods WHERE status = 'published'")[0]?.c ?? 0;

  const matricQuery = sp.matric?.trim();
  const student = matricQuery
    ? get<{
        id: number;
        matric_no: string;
        name: string;
        level: number;
        programme_name: string | null;
        department_name: string | null;
        faculty_name: string;
      }>(
        `SELECT s.id, s.matric_no, s.name, s.level, p.name as programme_name, dep.name as department_name, f.name as faculty_name
         FROM students s
         LEFT JOIN programmes p ON p.id = s.programme_id
         LEFT JOIN departments dep ON dep.id = s.department_id
         JOIN faculties f ON f.id = s.faculty_id
         WHERE UPPER(s.matric_no) = UPPER(?)`,
        [matricQuery]
      )
    : undefined;

  const studentExams = student
    ? all<{
        course_code: string;
        course_title: string;
        exam_date: string;
        slot_name: string;
        start_time: string;
        end_time: string;
        venue_names: string | null;
      }>(
        `SELECT c.course_code, c.course_title, d.exam_date, ts.name as slot_name, ts.start_time, ts.end_time,
                (SELECT GROUP_CONCAT(v.name, ', ') FROM exam_venues ev JOIN venues v ON v.id = ev.venue_id WHERE ev.exam_id = e.id) as venue_names
         FROM course_registrations cr
         JOIN exams e ON e.course_id = cr.course_id
         JOIN courses c ON c.id = e.course_id
         JOIN exam_days d ON d.id = e.exam_day_id
         JOIN time_slots ts ON ts.id = e.time_slot_id
         JOIN exam_periods ep ON ep.id = e.period_id
         WHERE cr.student_id = ? AND ep.status = 'published' AND e.status != 'cancelled'
         ORDER BY d.exam_date, ts.sort_order`,
        [student.id]
      )
    : [];

  const filters: string[] = ["ep.status = 'published'", "e.status != 'cancelled'"];
  const params: unknown[] = [];
  if (sp.faculty) { filters.push("f.id = ?"); params.push(Number(sp.faculty)); }
  if (sp.date) { filters.push("d.exam_date = ?"); params.push(sp.date); }
  if (sp.q) {
    filters.push("(c.course_code LIKE ? OR c.course_title LIKE ? OR p.name LIKE ? OR dep.name LIKE ?)");
    const like = `%${sp.q}%`;
    params.push(like, like, like, like);
  }

  const results = matricQuery
    ? []
    : all<{
        course_code: string;
        course_title: string;
        faculty_name: string;
        department_name: string | null;
        programme_name: string | null;
        exam_date: string;
        slot_name: string;
        start_time: string;
        end_time: string;
        venue_names: string;
      }>(
        `SELECT c.course_code, c.course_title, f.name as faculty_name, dep.name as department_name, p.name as programme_name,
                d.exam_date, ts.name as slot_name, ts.start_time, ts.end_time,
                (SELECT GROUP_CONCAT(v.name, ', ') FROM exam_venues ev JOIN venues v ON v.id = ev.venue_id WHERE ev.exam_id = e.id) as venue_names
         FROM exams e
         JOIN courses c ON c.id = e.course_id
         JOIN faculties f ON f.id = e.faculty_id
         LEFT JOIN departments dep ON dep.id = c.department_id
         LEFT JOIN programmes p ON p.id = c.programme_id
         JOIN exam_days d ON d.id = e.exam_day_id
         JOIN time_slots ts ON ts.id = e.time_slot_id
         JOIN exam_periods ep ON ep.id = e.period_id
         WHERE ${filters.join(" AND ")}
         ORDER BY d.exam_date, ts.sort_order`,
        params
      );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-slate-900 text-white py-6 px-6 print:hidden">
        <p className="text-xs uppercase tracking-widest text-slate-300">University of A</p>
        <h1 className="text-xl font-bold">Public Examination Timetable</h1>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <form className="bg-white rounded-xl border border-slate-200 p-5 mb-4 flex flex-wrap gap-3 items-end print:hidden" method="get">
          <div className="min-w-[200px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">Search by Matriculation Number</label>
            <input name="matric" defaultValue={sp.matric ?? ""} placeholder="e.g. PHY/25/0001" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <button className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 cursor-pointer">Find My Timetable</button>
          {matricQuery && (
            <a href="/portal" className="text-xs text-slate-500 hover:underline pb-2">Clear and search all examinations</a>
          )}
        </form>

        {!matricQuery && (
          <form className="bg-white rounded-xl border border-slate-200 p-5 mb-6 flex flex-wrap gap-3 items-end print:hidden" method="get">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-xs font-medium text-slate-600 mb-1">Search by course code, title, department or programme</label>
              <input name="q" defaultValue={sp.q ?? ""} placeholder="e.g. PHY401" className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Faculty</label>
              <select name="faculty" defaultValue={sp.faculty ?? ""} className="rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">All Faculties</option>
                {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input name="date" type="date" defaultValue={sp.date ?? ""} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button className="rounded-md bg-slate-900 text-white text-sm font-semibold px-4 py-2 hover:bg-slate-800 cursor-pointer">Search</button>
          </form>
        )}

        {anyPublished === 0 ? (
          <EmptyState message="No examination timetable has been published yet. Please check back later." />
        ) : matricQuery ? (
          !student ? (
            <EmptyState message={`No student found with matriculation number "${matricQuery}".`} />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Your Examination Timetable</p>
                  <p className="font-semibold text-slate-900">{student.name} ({student.matric_no})</p>
                  <p className="text-sm text-slate-500">
                    {student.programme_name ?? student.department_name ?? student.faculty_name} — {student.level} Level
                  </p>
                </div>
                <span className="print:hidden"><PrintButton /></span>
              </div>
              {studentExams.length === 0 ? (
                <EmptyState message="No published examinations found for your registered courses yet." />
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th className="py-2">Course</th>
                      <th className="py-2">Date</th>
                      <th className="py-2">Time</th>
                      <th className="py-2">Venue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentExams.map((r, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-2 font-medium">{r.course_code}<div className="text-xs text-slate-400 font-normal">{r.course_title}</div></td>
                        <td className="py-2">{r.exam_date}</td>
                        <td className="py-2">{r.slot_name} ({r.start_time}–{r.end_time})</td>
                        <td className="py-2">{r.venue_names ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        ) : results.length === 0 ? (
          <EmptyState message="No examinations match your search." />
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex justify-between items-center mb-4 print:hidden">
              <p className="text-sm text-slate-500">{results.length} examination(s) found</p>
              <PrintButton />
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-2">Course</th>
                  <th className="py-2">Programme</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Time</th>
                  <th className="py-2">Venue</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100">
                    <td className="py-2 font-medium">{r.course_code}<div className="text-xs text-slate-400 font-normal">{r.course_title}</div></td>
                    <td className="py-2 text-slate-500">{r.programme_name ?? r.department_name ?? r.faculty_name}</td>
                    <td className="py-2">{r.exam_date}</td>
                    <td className="py-2">{r.slot_name} ({r.start_time}–{r.end_time})</td>
                    <td className="py-2">{r.venue_names ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-slate-400 mt-6 print:hidden">
          Also available via API: <code>/api/timetable</code>, <code>/api/courses</code>, <code>/api/venues</code>
        </p>
      </main>
    </div>
  );
}
