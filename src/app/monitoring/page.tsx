import { all } from "@/lib/db";
import { Card, KpiCard, PageHeader, EmptyState } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { ExamStatusControl, PaperStatusControl, InvigilatorControl } from "./MonitoringControls";

export default async function MonitoringPage({
  searchParams,
}: {
  searchParams: Promise<{ faculty?: string; date?: string; status?: string }>;
}) {
  const session = await getSession();
  const editable = session?.role === "MONITORING" || session?.role === "DAP";
  const sp = await searchParams;

  const faculties = all<{ id: number; name: string; code: string }>("SELECT id, name, code FROM faculties ORDER BY name");

  const filters: string[] = ["e.status != 'cancelled'"];
  const params: unknown[] = [];
  if (sp.faculty) { filters.push("e.faculty_id = ?"); params.push(Number(sp.faculty)); }
  if (sp.date) { filters.push("d.exam_date = ?"); params.push(sp.date); }
  if (sp.status) { filters.push("e.status = ?"); params.push(sp.status); }

  const exams = all<{
    id: number;
    course_code: string;
    course_title: string;
    faculty_code: string;
    exam_date: string;
    slot_name: string;
    start_time: string;
    end_time: string;
    expected_population: number;
    status: string;
    question_paper_status: string;
  }>(
    `SELECT e.id, c.course_code, c.course_title, f.code as faculty_code, d.exam_date, ts.name as slot_name, ts.start_time, ts.end_time, e.expected_population, e.status, e.question_paper_status
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN faculties f ON f.id = e.faculty_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     WHERE ${filters.join(" AND ")}
     ORDER BY d.exam_date, ts.sort_order`,
    params
  );

  const examIds = exams.map((e) => e.id);
  const venuesByExam = new Map<number, string[]>();
  const invigilatorsByExam = new Map<number, { id: number; name: string; status: string }[]>();
  if (examIds.length) {
    const placeholders = examIds.map(() => "?").join(",");
    const venueRows = all<{ exam_id: number; name: string; capacity_allocated: number }>(
      `SELECT ev.exam_id, v.name, ev.capacity_allocated FROM exam_venues ev JOIN venues v ON v.id = ev.venue_id WHERE ev.exam_id IN (${placeholders})`,
      examIds
    );
    for (const v of venueRows) {
      const list = venuesByExam.get(v.exam_id) ?? [];
      list.push(`${v.name} (${v.capacity_allocated})`);
      venuesByExam.set(v.exam_id, list);
    }
    const invigRows = all<{ exam_id: number; id: number; name: string; status: string }>(
      `SELECT ei.exam_id, ei.id, i.name, ei.status FROM exam_invigilators ei JOIN invigilators i ON i.id = ei.invigilator_id WHERE ei.exam_id IN (${placeholders})`,
      examIds
    );
    for (const r of invigRows) {
      const list = invigilatorsByExam.get(r.exam_id) ?? [];
      list.push({ id: r.id, name: r.name, status: r.status });
      invigilatorsByExam.set(r.exam_id, list);
    }
  }

  const statusCounts = {
    total: exams.length,
    ongoing: exams.filter((e) => e.status === "ongoing").length,
    completed: exams.filter((e) => e.status === "completed").length,
    delayed: exams.filter((e) => e.status === "delayed" || e.status === "incident").length,
    papersOutstanding: exams.filter((e) => e.question_paper_status === "pending").length,
  };

  return (
    <div>
      <PageHeader
        title="Examination Command Centre"
        subtitle={editable ? "Monitor invigilator attendance, question paper status and examination progress across every venue." : "Read-only view of examination progress across every venue and faculty."}
      />

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <KpiCard label="Examinations" value={statusCounts.total} />
        <KpiCard label="Ongoing" value={statusCounts.ongoing} tone="blue" />
        <KpiCard label="Completed" value={statusCounts.completed} tone="green" />
        <KpiCard label="Delayed / Incident" value={statusCounts.delayed} tone={statusCounts.delayed ? "red" : "green"} />
        <KpiCard label="Question Papers Outstanding" value={statusCounts.papersOutstanding} tone={statusCounts.papersOutstanding ? "amber" : "green"} />
      </div>

      <Card className="p-4 mb-6">
        <form className="flex flex-wrap gap-3 items-end" method="get">
          <div>
            <label className="block text-[11px] text-slate-500">Faculty</label>
            <select name="faculty" defaultValue={sp.faculty ?? ""} className="rounded-md border border-slate-300 px-2 py-1.5 text-xs">
              <option value="">All</option>
              {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500">Date</label>
            <input name="date" type="date" defaultValue={sp.date ?? ""} className="rounded-md border border-slate-300 px-2 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500">Status</label>
            <select name="status" defaultValue={sp.status ?? ""} className="rounded-md border border-slate-300 px-2 py-1.5 text-xs">
              <option value="">All</option>
              {["scheduled", "ongoing", "completed", "delayed", "incident"].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <button className="rounded-md bg-slate-800 text-white text-xs font-semibold px-3 py-1.5 hover:bg-slate-700 cursor-pointer">Filter</button>
          <a href="/monitoring" className="text-xs text-slate-500 hover:underline">Clear</a>
        </form>
      </Card>

      <Card className="p-5">
        {exams.length === 0 ? (
          <EmptyState message="No examinations match the current filters." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Course</th>
                <th className="py-2">Faculty</th>
                <th className="py-2">Date / Time</th>
                <th className="py-2">Venue(s)</th>
                <th className="py-2">Students</th>
                <th className="py-2">Invigilators</th>
                <th className="py-2">Paper</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((e) => (
                <tr key={e.id} className="border-b border-slate-100 align-top">
                  <td className="py-2 font-medium">{e.course_code}<div className="text-xs text-slate-400 font-normal">{e.course_title}</div></td>
                  <td className="py-2">{e.faculty_code}</td>
                  <td className="py-2 text-slate-500">{e.exam_date}<div className="text-xs">{e.slot_name} {e.start_time}-{e.end_time}</div></td>
                  <td className="py-2 text-slate-500">{(venuesByExam.get(e.id) ?? []).join(", ") || "—"}</td>
                  <td className="py-2">{e.expected_population}</td>
                  <td className="py-2 space-y-1 min-w-[140px]">
                    {(invigilatorsByExam.get(e.id) ?? []).length === 0 ? (
                      <span className="text-xs text-slate-400">None assigned</span>
                    ) : (
                      (invigilatorsByExam.get(e.id) ?? []).map((i) => (
                        <InvigilatorControl key={i.id} id={i.id} name={i.name} status={i.status} editable={editable} />
                      ))
                    )}
                  </td>
                  <td className="py-2"><PaperStatusControl examId={e.id} status={e.question_paper_status} editable={editable} /></td>
                  <td className="py-2"><ExamStatusControl examId={e.id} status={e.status} editable={editable} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
