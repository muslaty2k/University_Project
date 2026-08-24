import { all } from "@/lib/db";
import { Card, PageHeader } from "@/components/ui";
import { CreateVenueForm, AllocateVenueForm } from "./VenueForms";

export default async function VenuesPage() {
  const venues = all<{ id: number; name: string; code: string; building: string; capacity: number }>(
    "SELECT id, name, code, building, capacity FROM venues ORDER BY name"
  );
  const faculties = all<{ id: number; name: string }>("SELECT id, name FROM faculties ORDER BY name");
  const periodsRaw = all<{ id: number; session: string; semester: string }>(
    "SELECT id, session, semester FROM exam_periods ORDER BY start_date DESC"
  );
  const periods = periodsRaw.map((p) => ({ id: p.id, label: `${p.session} — ${p.semester}` }));

  const allocations = all<{
    venue_name: string;
    faculty_name: string;
    period_label: string;
    capacity_allocated: number;
    locked: number;
  }>(
    `SELECT v.name as venue_name, f.name as faculty_name, ep.session || ' — ' || ep.semester as period_label, va.capacity_allocated, va.locked
     FROM venue_allocations va
     JOIN venues v ON v.id = va.venue_id
     JOIN faculties f ON f.id = va.faculty_id
     JOIN exam_periods ep ON ep.id = va.period_id
     ORDER BY ep.start_date DESC, v.name`
  );

  return (
    <div>
      <PageHeader title="Venues & Allocation" subtitle="Set venue capacity and allocate locked examination spaces to each Sub-Dean." />

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Create Venue</h2>
          <CreateVenueForm />
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Allocate Venue to Faculty</h2>
          {periods.length === 0 ? (
            <p className="text-sm text-slate-500">Create an examination period first under Dates &amp; Periods.</p>
          ) : (
            <AllocateVenueForm venues={venues} faculties={faculties} periods={periods} />
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">All Venues ({venues.length})</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Venue</th>
                <th className="py-2">Building</th>
                <th className="py-2">Capacity</th>
              </tr>
            </thead>
            <tbody>
              {venues.map((v) => (
                <tr key={v.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{v.name} <span className="text-xs text-slate-400">({v.code})</span></td>
                  <td className="py-2 text-slate-500">{v.building}</td>
                  <td className="py-2">{v.capacity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Current Allocations ({allocations.length})</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Venue</th>
                <th className="py-2">Faculty</th>
                <th className="py-2">Period</th>
                <th className="py-2">Capacity</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((a, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="py-2">{a.venue_name}</td>
                  <td className="py-2">{a.faculty_name}</td>
                  <td className="py-2 text-slate-500">{a.period_label}</td>
                  <td className="py-2">{a.capacity_allocated} 🔒</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
