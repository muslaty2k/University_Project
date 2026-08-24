import { all } from "@/lib/db";
import { Card, PageHeader, StatusBadge } from "@/components/ui";
import { ROLE_LABELS } from "@/lib/auth";
import OnboardForm from "./OnboardForm";
import { toggleUserActiveAction } from "./actions";

export default async function UsersPage() {
  const faculties = all<{ id: number; name: string }>("SELECT id, name FROM faculties ORDER BY name");
  const users = all<{
    id: number;
    name: string;
    email: string;
    role: string;
    is_active: number;
    faculty_name: string | null;
    created_at: string;
  }>(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, f.name as faculty_name, u.created_at
     FROM users u LEFT JOIN faculties f ON f.id = u.faculty_id
     ORDER BY u.created_at DESC`
  );

  return (
    <div>
      <PageHeader title="Onboard Staff" subtitle="Only the Director, Academic Planning can create login accounts for Sub-Deans, the Monitoring Team, Academic Planning staff, the Registrar, VC and DVC." />

      <Card className="p-5 mb-6">
        <OnboardForm faculties={faculties} />
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-slate-800 mb-3">All Onboarded Staff ({users.length})</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-slate-500 border-b border-slate-200">
              <th className="py-2">Name</th>
              <th className="py-2">Email</th>
              <th className="py-2">Role</th>
              <th className="py-2">Faculty</th>
              <th className="py-2">Status</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-slate-100">
                <td className="py-2 font-medium">{u.name}</td>
                <td className="py-2 text-slate-500">{u.email}</td>
                <td className="py-2">{ROLE_LABELS[u.role as keyof typeof ROLE_LABELS]}</td>
                <td className="py-2 text-slate-500">{u.faculty_name ?? "—"}</td>
                <td className="py-2">
                  <StatusBadge status={u.is_active ? "confirmed" : "cancelled"} />
                </td>
                <td className="py-2 text-right">
                  {u.role !== "DAP" && (
                    <form
                      action={async () => {
                        "use server";
                        await toggleUserActiveAction(u.id);
                      }}
                    >
                      <button className="text-xs font-medium text-slate-600 hover:text-red-600 cursor-pointer">
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
