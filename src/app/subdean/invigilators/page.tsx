import { all } from "@/lib/db";
import { Card, PageHeader, EmptyState, StatusBadge } from "@/components/ui";
import { guardRole } from "@/lib/guard";
import { AddInvigilatorForm, AssignInvigilatorForm } from "./Forms";

export default async function InvigilatorsPage() {
  const user = await guardRole("SUB_DEAN");
  const facultyId = user.facultyId!;

  const invigilators = all<{ id: number; name: string; email: string | null; phone: string | null; active: number }>(
    "SELECT id, name, email, phone, active FROM invigilators WHERE faculty_id = ? ORDER BY name",
    [facultyId]
  );

  const exams = all<{ id: number; course_code: string; exam_date: string; slot_name: string }>(
    `SELECT e.id, c.course_code, d.exam_date, ts.name as slot_name
     FROM exams e JOIN courses c ON c.id = e.course_id JOIN exam_days d ON d.id = e.exam_day_id JOIN time_slots ts ON ts.id = e.time_slot_id
     WHERE e.faculty_id = ? AND e.status != 'cancelled' ORDER BY d.exam_date, ts.sort_order`,
    [facultyId]
  );

  const assignments = all<{
    course_code: string;
    exam_date: string;
    slot_name: string;
    invigilator_name: string;
    status: string;
  }>(
    `SELECT c.course_code, d.exam_date, ts.name as slot_name, i.name as invigilator_name, ei.status
     FROM exam_invigilators ei
     JOIN exams e ON e.id = ei.exam_id
     JOIN courses c ON c.id = e.course_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     JOIN invigilators i ON i.id = ei.invigilator_id
     WHERE e.faculty_id = ? ORDER BY d.exam_date, ts.sort_order`,
    [facultyId]
  );

  return (
    <div>
      <PageHeader title="Invigilators" subtitle="Populate invigilators for your faculty and assign them to examinations. The system prevents double-booking an invigilator across simultaneous exams." />

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Add Invigilator</h2>
          <AddInvigilatorForm />
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Assign to Examination</h2>
          {exams.length === 0 || invigilators.length === 0 ? (
            <EmptyState message="Schedule an examination and add an invigilator first." />
          ) : (
            <AssignInvigilatorForm
              exams={exams.map((e) => ({ id: e.id, label: `${e.course_code} — ${e.exam_date} (${e.slot_name})` }))}
              invigilators={invigilators.map((i) => ({ id: i.id, label: i.name }))}
            />
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Faculty Invigilators ({invigilators.length})</h2>
          {invigilators.length === 0 ? (
            <EmptyState message="No invigilators added yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {invigilators.map((i) => (
                <li key={i.id} className="flex justify-between border-b border-slate-100 pb-2">
                  <span>{i.name}</span>
                  <span className="text-slate-400 text-xs">{i.email ?? i.phone ?? "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Assignments ({assignments.length})</h2>
          {assignments.length === 0 ? (
            <EmptyState message="No invigilators assigned yet." />
          ) : (
            <ul className="space-y-2 text-sm">
              {assignments.map((a, i) => (
                <li key={i} className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <span>{a.course_code} — {a.invigilator_name}</span>
                  <span className="text-slate-500 flex items-center gap-2 text-xs">{a.exam_date} · {a.slot_name} <StatusBadge status={a.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
