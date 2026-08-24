"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit, notify } from "@/lib/audit";

export async function approveCourseRequestAction(requestId: number) {
  const dap = await guardRole("DAP");
  const req = get<{
    id: number;
    requested_by: number;
    faculty_id: number;
    course_code: string;
    course_title: string;
    course_credit: number | null;
    course_unit: number | null;
    semester: string;
    population: number;
  }>("SELECT * FROM course_requests WHERE id = ? AND status = 'pending'", [requestId]);
  if (!req) return;

  const currentSession = get<{ session: string }>("SELECT session FROM exam_periods ORDER BY start_date DESC LIMIT 1")?.session ?? "2025/2026";

  const existing = get("SELECT id FROM courses WHERE course_code = ? AND session = ? AND semester = ?", [
    req.course_code,
    currentSession,
    req.semester,
  ]);
  if (!existing) {
    run(
      `INSERT INTO courses (faculty_id, course_code, course_title, course_credit, course_unit, course_status, semester, population, session, source)
       VALUES (?, ?, ?, ?, ?, 'Core', ?, ?, ?, 'approved_request')`,
      [req.faculty_id, req.course_code, req.course_title, req.course_credit, req.course_unit, req.semester, req.population, currentSession]
    );
  }

  run("UPDATE course_requests SET status = 'approved', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?", [dap.id, requestId]);
  notify(req.requested_by, `Your request to add course ${req.course_code} — ${req.course_title} was approved and is now in the course master list.`, "approval");
  logAudit(dap.id, "APPROVE_COURSE_REQUEST", "course_requests", requestId, null, { course_code: req.course_code });
  revalidatePath("/dap/requests");
}

export async function rejectCourseRequestAction(requestId: number, reason: string) {
  const dap = await guardRole("DAP");
  const req = get<{ requested_by: number; course_code: string }>("SELECT requested_by, course_code FROM course_requests WHERE id = ?", [requestId]);
  if (!req) return;
  run("UPDATE course_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?", [dap.id, requestId]);
  notify(req.requested_by, `Your request to add course ${req.course_code} was rejected.${reason ? ` Reason: ${reason}` : ""}`, "rejection");
  logAudit(dap.id, "REJECT_COURSE_REQUEST", "course_requests", requestId, null, { reason });
  revalidatePath("/dap/requests");
}
