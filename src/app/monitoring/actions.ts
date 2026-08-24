"use server";

import { revalidatePath } from "next/cache";
import { run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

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
