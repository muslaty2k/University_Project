import { NextRequest, NextResponse } from "next/server";
import { all } from "@/lib/db";

// GET /api/timetable?faculty=CODE&course=CODE&date=YYYY-MM-DD
// Returns only the published, approved examination timetable.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const faculty = searchParams.get("faculty");
  const course = searchParams.get("course");
  const date = searchParams.get("date");

  const filters = ["ep.status = 'published'", "e.status != 'cancelled'"];
  const params: unknown[] = [];
  if (faculty) { filters.push("f.code = ?"); params.push(faculty); }
  if (course) { filters.push("c.course_code = ?"); params.push(course); }
  if (date) { filters.push("d.exam_date = ?"); params.push(date); }

  const rows = all(
    `SELECT c.course_code, c.course_title, f.code as faculty, f.name as faculty_name, d.exam_date, ts.name as slot, ts.start_time, ts.end_time,
            (SELECT GROUP_CONCAT(v.name, ', ') FROM exam_venues ev JOIN venues v ON v.id = ev.venue_id WHERE ev.exam_id = e.id) as venues,
            e.expected_population, e.status
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN faculties f ON f.id = e.faculty_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     JOIN exam_periods ep ON ep.id = e.period_id
     WHERE ${filters.join(" AND ")}
     ORDER BY d.exam_date, ts.sort_order`,
    params
  );

  return NextResponse.json({ count: rows.length, results: rows });
}
