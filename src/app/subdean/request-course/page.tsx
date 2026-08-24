import { all } from "@/lib/db";
import { Card, PageHeader, EmptyState, StatusBadge } from "@/components/ui";
import { guardRole } from "@/lib/guard";
import RequestForm from "./RequestForm";

export default async function RequestCoursePage() {
  const user = await guardRole("SUB_DEAN");
  const myRequests = all<{ course_code: string; course_title: string; status: string; created_at: string }>(
    "SELECT course_code, course_title, status, created_at FROM course_requests WHERE requested_by = ? ORDER BY created_at DESC",
    [user.id]
  );

  return (
    <div>
      <PageHeader title="Request a Course" subtitle="Courses not found in the master list uploaded by the Director, Academic Planning must be requested here for approval." />

      <Card className="p-5 mb-6">
        <RequestForm />
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-slate-800 mb-3">Your Requests</h2>
        {myRequests.length === 0 ? (
          <EmptyState message="You have not requested any courses." />
        ) : (
          <ul className="space-y-2 text-sm">
            {myRequests.map((r, i) => (
              <li key={i} className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span>{r.course_code} — {r.course_title}</span>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
