import { all } from "@/lib/db";
import { Card, PageHeader, StatusBadge, EmptyState } from "@/components/ui";
import RequestActions from "./RequestActions";

export default async function RequestsPage() {
  const requests = all<{
    id: number;
    course_code: string;
    course_title: string;
    semester: string;
    population: number;
    reason: string | null;
    status: string;
    faculty_name: string;
    requester_name: string;
    created_at: string;
  }>(
    `SELECT cr.id, cr.course_code, cr.course_title, cr.semester, cr.population, cr.reason, cr.status, f.name as faculty_name, u.name as requester_name, cr.created_at
     FROM course_requests cr
     JOIN faculties f ON f.id = cr.faculty_id
     JOIN users u ON u.id = cr.requested_by
     ORDER BY cr.created_at DESC`
  );

  return (
    <div>
      <PageHeader title="Course Requests" subtitle="Courses requested by Sub-Deans that were not found in the master course list, awaiting your approval." />
      <Card className="p-5">
        {requests.length === 0 ? (
          <EmptyState message="No course requests have been submitted." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Course</th>
                <th className="py-2">Faculty</th>
                <th className="py-2">Requested By</th>
                <th className="py-2">Reason</th>
                <th className="py-2">Status</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{r.course_code}<div className="text-xs text-slate-400 font-normal">{r.course_title}</div></td>
                  <td className="py-2">{r.faculty_name}</td>
                  <td className="py-2 text-slate-500">{r.requester_name}</td>
                  <td className="py-2 text-slate-500 max-w-xs truncate">{r.reason ?? "—"}</td>
                  <td className="py-2"><StatusBadge status={r.status} /></td>
                  <td className="py-2">{r.status === "pending" && <RequestActions id={r.id} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
