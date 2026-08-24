"use server";

import * as XLSX from "xlsx";
import { revalidatePath } from "next/cache";
import { all, get, run, tx } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

interface InvalidRow {
  row: number;
  reason: string;
  data: Record<string, unknown>;
}

export interface ImportState {
  error?: string;
  summary?: {
    newRows: number;
    duplicates: number;
    invalid: InvalidRow[];
  };
}

interface RawRow {
  Faculty?: string;
  Department?: string;
  Programme?: string;
  "Course Code"?: string;
  "Course Title"?: string;
  "Course Credit"?: number;
  "Course Unit"?: number;
  "Course Status"?: string;
  Semester?: string;
  Population?: number;
}

export async function importCoursesAction(_prev: ImportState, formData: FormData): Promise<ImportState> {
  const dap = await guardRole("DAP");
  const file = formData.get("file") as File | null;
  const session = String(formData.get("session") ?? "").trim();
  if (!file || file.size === 0) return { error: "Select an Excel (.xlsx) file exported in the required format." };
  if (!session) return { error: "Specify the academic session this course list applies to (e.g. 2025/2026)." };

  let rows: RawRow[];
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: "" });
  } catch {
    return { error: "Could not read the file. Please upload a valid .xlsx file." };
  }

  if (rows.length === 0) return { error: "The uploaded sheet has no data rows." };

  const facultyList = all<{ id: number; name: string }>("SELECT id, name FROM faculties");
  const departmentList = all<{ id: number; faculty_id: number; name: string }>("SELECT id, faculty_id, name FROM departments");
  const programmeList = all<{ id: number; department_id: number; name: string }>("SELECT id, department_id, name FROM programmes");
  const facByName = new Map(facultyList.map((f) => [f.name.trim().toLowerCase(), f]));

  const invalid: InvalidRow[] = [];
  let newRows = 0;
  let duplicates = 0;

  tx(() => {
    rows.forEach((row, idx) => {
      const facultyName = String(row.Faculty ?? "").trim();
      const departmentName = String(row.Department ?? "").trim();
      const programmeName = String(row.Programme ?? "").trim();
      const courseCode = String(row["Course Code"] ?? "").trim().toUpperCase();
      const courseTitle = String(row["Course Title"] ?? "").trim();
      const semester = String(row.Semester ?? "").trim();
      const status = String(row["Course Status"] ?? "Core").trim();
      const credit = Number(row["Course Credit"] ?? 0) || null;
      const unit = Number(row["Course Unit"] ?? 0) || null;
      const population = Number(row.Population ?? 0) || 0;
      const excelRowNumber = idx + 2; // header is row 1

      if (!facultyName || !courseCode || !courseTitle || !semester) {
        invalid.push({
          row: excelRowNumber,
          reason: "Missing required field(s): Faculty, Course Code, Course Title or Semester.",
          data: row as Record<string, unknown>,
        });
        return;
      }
      if (!["Harmattan", "Rain"].includes(semester)) {
        invalid.push({
          row: excelRowNumber,
          reason: `Semester must be "Harmattan" or "Rain", got "${semester}".`,
          data: row as Record<string, unknown>,
        });
        return;
      }
      const faculty = facByName.get(facultyName.toLowerCase());
      if (!faculty) {
        invalid.push({
          row: excelRowNumber,
          reason: `Unknown faculty "${facultyName}". Ask DAP to create the faculty first.`,
          data: row as Record<string, unknown>,
        });
        return;
      }
      const department = departmentList.find(
        (d) => d.faculty_id === faculty.id && d.name.trim().toLowerCase() === departmentName.toLowerCase()
      );
      const programme = department
        ? programmeList.find((p) => p.department_id === department.id && p.name.trim().toLowerCase() === programmeName.toLowerCase())
        : undefined;

      const dup = get<{ id: number }>("SELECT id FROM courses WHERE course_code = ? AND session = ? AND semester = ?", [
        courseCode,
        session,
        semester,
      ]);
      if (dup) {
        duplicates++;
        return;
      }

      run(
        `INSERT INTO courses (faculty_id, department_id, programme_id, course_code, course_title, course_credit, course_unit, course_status, semester, population, session, source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'import')`,
        [
          faculty.id,
          department?.id ?? null,
          programme?.id ?? null,
          courseCode,
          courseTitle,
          credit,
          unit,
          ["Core", "Elective"].includes(status) ? status : "Core",
          semester,
          population,
          session,
        ]
      );
      newRows++;
    });

    logAudit(dap.id, "IMPORT_COURSES", "courses", null, null, { newRows, duplicates, invalid: invalid.length, session });
  });

  revalidatePath("/dap/courses");
  return { summary: { newRows, duplicates, invalid } };
}
