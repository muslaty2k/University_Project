import { NextResponse } from "next/server";
import { all } from "@/lib/db";

export async function GET(_req: Request, { params }: { params: Promise<{ facultyId: string }> }) {
  const { facultyId } = await params;
  const rows = all(
    `SELECT c.course_code, c.course_title, d.exam_date, ts.name as slot, ts.start_time, ts.end_time,
            (SELECT GROUP_CONCAT(v.name, ', ') FROM exam_venues ev JOIN venues v ON v.id = ev.venue_id WHERE ev.exam_id = e.id) as venues
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN faculties f ON f.id = e.faculty_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     JOIN exam_periods ep ON ep.id = e.period_id
     WHERE ep.status = 'published' AND e.status != 'cancelled' AND (f.id = ? OR f.code = ?)
     ORDER BY d.exam_date, ts.sort_order`,
    [Number(facultyId) || 0, facultyId]
  );
  return NextResponse.json({ count: rows.length, results: rows });
}
