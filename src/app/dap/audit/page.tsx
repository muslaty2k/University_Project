import { all } from "@/lib/db";
import { Card, PageHeader, EmptyState } from "@/components/ui";

export default async function AuditPage() {
  const logs = all<{
    id: number;
    action: string;
    entity: string;
    entity_id: string | null;
    before_json: string | null;
    after_json: string | null;
    created_at: string;
    name: string | null;
  }>(
    `SELECT a.id, a.action, a.entity, a.entity_id, a.before_json, a.after_json, a.created_at, u.name
     FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC LIMIT 300`
  );

  return (
    <div>
      <PageHeader title="Audit Trail" subtitle="Every significant change made in the system, with previous and new values." />
      <Card className="p-5">
        {logs.length === 0 ? (
          <EmptyState message="No actions recorded yet." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">When</th>
                <th className="py-2">Who</th>
                <th className="py-2">Action</th>
                <th className="py-2">Entity</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 align-top">
                  <td className="py-2 text-slate-400 whitespace-nowrap">{l.created_at}</td>
                  <td className="py-2">{l.name ?? "System"}</td>
                  <td className="py-2 font-medium">{l.action.replace(/_/g, " ")}</td>
                  <td className="py-2 text-slate-500">{l.entity}{l.entity_id ? ` #${l.entity_id}` : ""}</td>
                  <td className="py-2 text-xs text-slate-500 max-w-md">
                    {l.before_json && <div>Before: <code>{l.before_json}</code></div>}
                    {l.after_json && <div>After: <code>{l.after_json}</code></div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
