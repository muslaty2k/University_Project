import { all } from "@/lib/db";
import { Card, PageHeader, EmptyState } from "@/components/ui";
import { guardRole } from "@/lib/guard";
import ReleaseForm from "./ReleaseForm";

export default async function SubDeanVenuesPage() {
  const user = await guardRole("SUB_DEAN");
  const facultyId = user.facultyId!;

  const allocations = all<{
    id: number;
    venue_name: string;
    capacity_allocated: number;
    session: string;
    semester: string;
    period_id: number;
  }>(
    `SELECT va.id, v.name as venue_name, va.capacity_allocated, ep.session, ep.semester, ep.id as period_id
     FROM venue_allocations va JOIN venues v ON v.id = va.venue_id JOIN exam_periods ep ON ep.id = va.period_id
     WHERE va.faculty_id = ? ORDER BY ep.start_date DESC`,
    [facultyId]
  );

  const releases = all<{
    venue_name: string;
    exam_date: string;
    weekday: string;
    slot_name: string;
    note: string | null;
    created_at: string;
  }>(
    `SELECT v.name as venue_name, d.exam_date, d.weekday, ts.name as slot_name, vr.note, vr.created_at
     FROM venue_releases vr
     JOIN venue_allocations va ON va.id = vr.venue_allocation_id
     JOIN venues v ON v.id = va.venue_id
     JOIN exam_days d ON d.id = vr.exam_day_id
     JOIN time_slots ts ON ts.id = vr.time_slot_id
     WHERE va.faculty_id = ? ORDER BY vr.created_at DESC`,
    [facultyId]
  );

  const periodIds = [...new Set(allocations.map((a) => a.period_id))];
  const days = periodIds.length
    ? all<{ id: number; exam_date: string; weekday: string; day_number: number }>(
        `SELECT id, exam_date, weekday, day_number FROM exam_days WHERE period_id IN (${periodIds.map(() => "?").join(",")}) ORDER BY day_number`,
        periodIds
      )
    : [];
  const slots = periodIds.length
    ? all<{ id: number; name: string; start_time: string; end_time: string }>(
        `SELECT id, name, start_time, end_time FROM time_slots WHERE period_id IN (${periodIds.map(() => "?").join(",")}) AND active = 1 ORDER BY sort_order`,
        periodIds
      )
    : [];

  return (
    <div>
      <PageHeader
        title="My Allocated Venues"
        subtitle="Venues the Director, Academic Planning has locked to your faculty. You may release a specific day and time slot to a faculty sharing the venue when you have no examination scheduled then."
      />

      <Card className="p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-3">Locked Allocations</h2>
        {allocations.length === 0 ? (
          <EmptyState message="No venues allocated to your faculty yet." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Venue</th>
                <th className="py-2">Capacity</th>
                <th className="py-2">Period</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((a) => (
                <tr key={a.id} className="border-b border-slate-100">
                  <td className="py-2">🔒 {a.venue_name}</td>
                  <td className="py-2">{a.capacity_allocated}</td>
                  <td className="py-2 text-slate-500">{a.session} — {a.semester}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-3">Release a Space</h2>
        {allocations.length === 0 ? (
          <EmptyState message="Nothing to release yet." />
        ) : (
          <ReleaseForm
            allocations={allocations.map((a) => ({ id: a.id, label: `${a.venue_name} (${a.capacity_allocated} seats)` }))}
            days={days.map((d) => ({ id: d.id, label: `Day ${d.day_number}: ${d.exam_date} (${d.weekday})` }))}
            slots={slots.map((s) => ({ id: s.id, label: `${s.name} (${s.start_time}–${s.end_time})` }))}
          />
        )}
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-slate-800 mb-3">Released Slots History</h2>
        {releases.length === 0 ? (
          <EmptyState message="You have not released any slots yet." />
        ) : (
          <ul className="space-y-2 text-sm">
            {releases.map((r, i) => (
              <li key={i} className="flex justify-between border-b border-slate-100 pb-2">
                <span>{r.venue_name} — {r.exam_date} ({r.weekday}), {r.slot_name}</span>
                {r.note && <span className="text-slate-400 text-xs">{r.note}</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
