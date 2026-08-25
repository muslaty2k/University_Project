"use server";

import { revalidatePath } from "next/cache";
import { all, get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit, notify } from "@/lib/audit";

export async function markInvigilatorStatusAction(examInvigilatorId: number, status: string) {
  const user = await guardRole("MONITORING", "DAP");
  run("UPDATE exam_invigilators SET status = ?, marked_by = ?, marked_at = datetime('now') WHERE id = ?", [status, user.id, examInvigilatorId]);
  logAudit(user.id, "MARK_INVIGILATOR_ATTENDANCE", "exam_invigilators", examInvigilatorId, null, { status });
  revalidatePath("/monitoring");
}

export async function updateQuestionPaperStatusAction(examId: number, status: string) {
  const user = await guardRole("MONITORING", "DAP");
  run("UPDATE exams SET question_paper_status = ?, updated_at = datetime('now') WHERE id = ?", [status, examId]);
  logAudit(user.id, "UPDATE_QUESTION_PAPER_STATUS", "exams", examId, null, { status });
  revalidatePath("/monitoring");
}

export async function updateExamStatusAction(examId: number, status: string) {
  const user = await guardRole("MONITORING", "DAP");
  run("UPDATE exams SET status = ?, updated_at = datetime('now') WHERE id = ?", [status, examId]);
  logAudit(user.id, "UPDATE_EXAM_STATUS", "exams", examId, null, { status });
  revalidatePath("/monitoring");
}

export async function reportIncidentAction(formData: FormData) {
  const user = await guardRole("MONITORING", "DAP");
  const examId = Number(formData.get("exam_id"));
  const severity = String(formData.get("severity") ?? "medium");
  const description = String(formData.get("description") ?? "").trim();
  if (!examId || !description) return;

  run("INSERT INTO exam_incidents (exam_id, reported_by, severity, description) VALUES (?, ?, ?, ?)", [
    examId,
    user.id,
    ["low", "medium", "high", "critical"].includes(severity) ? severity : "medium",
    description,
  ]);
  run("UPDATE exams SET status = 'incident', updated_at = datetime('now') WHERE id = ?", [examId]);
  logAudit(user.id, "REPORT_INCIDENT", "exam_incidents", examId, null, { severity, description });

  const exam = get<{ faculty_id: number; course_code: string }>(
    `SELECT e.faculty_id, c.course_code FROM exams e JOIN courses c ON c.id = e.course_id WHERE e.id = ?`,
    [examId]
  );
  if (exam) {
    const recipients = all<{ id: number }>(
      `SELECT id FROM users WHERE role = 'DAP' OR (role = 'SUB_DEAN' AND faculty_id = ?)`,
      [exam.faculty_id]
    );
    for (const r of recipients) {
      notify(r.id, `🔴 Incident reported for ${exam.course_code}: ${description}`, "incident", "/monitoring");
    }
  }
  revalidatePath("/monitoring");
  revalidatePath("/dap");
}

export async function resolveIncidentAction(formData: FormData) {
  const user = await guardRole("MONITORING", "DAP");
  const incidentId = Number(formData.get("incident_id"));
  const resolutionNote = String(formData.get("resolution_note") ?? "").trim();
  if (!incidentId) return;

  run(
    "UPDATE exam_incidents SET status = 'resolved', resolution_note = ?, resolved_by = ?, resolved_at = datetime('now') WHERE id = ?",
    [resolutionNote || null, user.id, incidentId]
  );
  logAudit(user.id, "RESOLVE_INCIDENT", "exam_incidents", incidentId, null, { resolutionNote });
  revalidatePath("/monitoring");
  revalidatePath("/dap");
}

export async function logMonitoringNoteAction(formData: FormData) {
  const user = await guardRole("MONITORING", "DAP");
  const examId = Number(formData.get("exam_id"));
  const item = String(formData.get("item") ?? "general");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (!examId || !status) return;
  run("INSERT INTO monitoring_logs (exam_id, item, status, note, recorded_by) VALUES (?, ?, ?, ?, ?)", [examId, item, status, note || null, user.id]);
  logAudit(user.id, "LOG_MONITORING_NOTE", "monitoring_logs", examId, null, { item, status, note });
  revalidatePath("/monitoring");
}
