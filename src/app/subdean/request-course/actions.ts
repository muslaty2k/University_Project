"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit, notify } from "@/lib/audit";

export interface RequestState {
  error?: string;
  success?: string;
}

export async function requestCourseAction(_prev: RequestState, formData: FormData): Promise<RequestState> {
  const user = await guardRole("SUB_DEAN");
  const courseCode = String(formData.get("course_code") ?? "").trim().toUpperCase();
  const courseTitle = String(formData.get("course_title") ?? "").trim();
  const semester = String(formData.get("semester") ?? "");
  const population = Number(formData.get("population") ?? 0);
  const credit = Number(formData.get("credit") ?? 0) || null;
  const unit = Number(formData.get("unit") ?? 0) || null;
  const reason = String(formData.get("reason") ?? "").trim();

  if (!courseCode || !courseTitle || !semester) return { error: "Course code, title and semester are required." };

  const existsInMaster = get("SELECT id FROM courses WHERE course_code = ?", [courseCode]);
  if (existsInMaster) return { error: `${courseCode} already exists in the master course list — no request needed.` };

  const dap = get<{ id: number }>("SELECT id FROM users WHERE role = 'DAP' LIMIT 1");

  const result = run(
    `INSERT INTO course_requests (requested_by, faculty_id, course_code, course_title, course_credit, course_unit, semester, population, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [user.id, user.facultyId, courseCode, courseTitle, credit, unit, semester, population, reason || null]
  );
  logAudit(user.id, "REQUEST_COURSE", "course_requests", result.lastInsertRowid, null, { courseCode, courseTitle });
  if (dap) notify(dap.id, `${user.name} requested a new course not in the master list: ${courseCode} — ${courseTitle}.`, "request", "/dap/requests");

  revalidatePath("/subdean/request-course");
  return { success: `Request for ${courseCode} submitted to the Director, Academic Planning for approval.` };
}
