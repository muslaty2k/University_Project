"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";
import { invigilatorHasConflict } from "@/lib/scheduling";

export interface FormState {
  error?: string;
  success?: string;
}

export async function addInvigilatorAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await guardRole("SUB_DEAN");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  if (!name) return { error: "Invigilator name is required." };

  const result = run(`INSERT INTO invigilators (name, email, phone, faculty_id) VALUES (?, ?, ?, ?)`, [name, email || null, phone || null, user.facultyId]);
  logAudit(user.id, "ADD_INVIGILATOR", "invigilators", result.lastInsertRowid, null, { name });
  revalidatePath("/subdean/invigilators");
  return { success: `${name} added as an invigilator.` };
}

export async function assignInvigilatorAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await guardRole("SUB_DEAN");
  const examId = Number(formData.get("exam_id"));
  const invigilatorId = Number(formData.get("invigilator_id"));
  if (!examId || !invigilatorId) return { error: "Select both an examination and an invigilator." };

  const exam = get<{ exam_day_id: number; time_slot_id: number; faculty_id: number }>(
    "SELECT exam_day_id, time_slot_id, faculty_id FROM exams WHERE id = ?",
    [examId]
  );
  if (!exam || exam.faculty_id !== user.facultyId) return { error: "Examination not found for your faculty." };

  if (invigilatorHasConflict(invigilatorId, exam.exam_day_id, exam.time_slot_id)) {
    return { error: "⚠ CONFLICT DETECTED — this invigilator is already assigned to another examination at the same day and time slot." };
  }

  const existing = get("SELECT id FROM exam_invigilators WHERE exam_id = ? AND invigilator_id = ?", [examId, invigilatorId]);
  if (existing) return { error: "This invigilator is already assigned to this examination." };

  run(`INSERT INTO exam_invigilators (exam_id, invigilator_id, status) VALUES (?, ?, 'assigned')`, [examId, invigilatorId]);
  logAudit(user.id, "ASSIGN_INVIGILATOR", "exam_invigilators", examId, null, { invigilatorId });
  revalidatePath("/subdean/invigilators");
  return { success: "Invigilator assigned successfully." };
}
