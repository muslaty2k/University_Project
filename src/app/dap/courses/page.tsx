import { all } from "@/lib/db";
import { Card, PageHeader, StatusBadge } from "@/components/ui";
import ImportForm from "./ImportForm";

export default async function CoursesPage() {
  const courses = all<{
    id: number;
    course_code: string;
    course_title: string;
    faculty_name: string;
    semester: string;
    population: number;
    course_status: string;
    session: string;
  }>(
    `SELECT c.id, c.course_code, c.course_title, f.name as faculty_name, c.semester, c.population, c.course_status, c.session
     FROM courses c JOIN faculties f ON f.id = c.faculty_id
     ORDER BY c.created_at DESC LIMIT 300`
  );

  return (
    <div>
      <PageHeader title="Course Master Data" subtitle="Upload the university course list for Sub-Deans to schedule against. This is the single source of truth for every faculty timetable." />

      <Card className="p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-3">Import Courses</h2>
        <ImportForm />
      </Card>

      <Card className="p-5">
        <h2 className="font-semibold text-slate-800 mb-3">Course Master List ({courses.length} shown)</h2>
        <div className="max-h-[32rem] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white">
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2">Code</th>
                <th className="py-2">Title</th>
                <th className="py-2">Faculty</th>
                <th className="py-2">Semester</th>
                <th className="py-2">Status</th>
                <th className="py-2">Population</th>
                <th className="py-2">Session</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id} className="border-b border-slate-100">
                  <td className="py-2 font-medium">{c.course_code}</td>
                  <td className="py-2">{c.course_title}</td>
                  <td className="py-2 text-slate-500">{c.faculty_name}</td>
                  <td className="py-2">{c.semester}</td>
                  <td className="py-2"><StatusBadge status={c.course_status.toLowerCase() === "core" ? "confirmed" : "assigned"} /></td>
                  <td className="py-2">{c.population}</td>
                  <td className="py-2 text-slate-400">{c.session}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
