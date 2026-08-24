import { NextRequest, NextResponse } from "next/server";
import { all } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const faculty = searchParams.get("faculty");
  const filters: string[] = [];
  const params: unknown[] = [];
  if (faculty) { filters.push("f.code = ?"); params.push(faculty); }
  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = all(
    `SELECT c.course_code, c.course_title, c.course_status, c.semester, c.population, f.code as faculty, f.name as faculty_name
     FROM courses c JOIN faculties f ON f.id = c.faculty_id ${where} ORDER BY c.course_code LIMIT 1000`,
    params
  );
  return NextResponse.json({ count: rows.length, results: rows });
}
