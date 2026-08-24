"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export interface ReleaseState {
  error?: string;
  success?: string;
}

export async function releaseVenueSlotAction(_prev: ReleaseState, formData: FormData): Promise<ReleaseState> {
  const user = await guardRole("SUB_DEAN");
  const allocationId = Number(formData.get("venue_allocation_id"));
  const examDayId = Number(formData.get("exam_day_id"));
  const timeSlotId = Number(formData.get("time_slot_id"));
  const note = String(formData.get("note") ?? "").trim();

  if (!allocationId || !examDayId || !timeSlotId) return { error: "Select venue allocation, day and time slot." };

  const allocation = get<{ id: number; faculty_id: number; venue_id: number }>(
    "SELECT id, faculty_id, venue_id FROM venue_allocations WHERE id = ?",
    [allocationId]
  );
  if (!allocation || allocation.faculty_id !== user.facultyId) return { error: "You may only release your own faculty's venue allocation." };

  // Rule 6: can only release if no examination is scheduled for that period (venue+day+slot).
  const scheduled = get<{ c: number }>(
    `SELECT COUNT(*) c FROM exams e JOIN exam_venues ev ON ev.exam_id = e.id
     WHERE ev.venue_id = ? AND e.exam_day_id = ? AND e.time_slot_id = ? AND e.faculty_id = ? AND e.status != 'cancelled'`,
    [allocation.venue_id, examDayId, timeSlotId, user.facultyId]
  );
  if ((scheduled?.c ?? 0) > 0) {
    return { error: "You have an examination scheduled in this venue for that day and time slot — it cannot be released." };
  }

  const existing = get("SELECT id FROM venue_releases WHERE venue_allocation_id = ? AND exam_day_id = ? AND time_slot_id = ?", [
    allocationId,
    examDayId,
    timeSlotId,
  ]);
  if (existing) return { error: "This day and time slot has already been released." };

  run(
    `INSERT INTO venue_releases (venue_allocation_id, exam_day_id, time_slot_id, released_by, note) VALUES (?, ?, ?, ?, ?)`,
    [allocationId, examDayId, timeSlotId, user.id, note || null]
  );
  logAudit(user.id, "RELEASE_VENUE_SLOT", "venue_releases", allocationId, null, { examDayId, timeSlotId });
  revalidatePath("/subdean/venues");
  return { success: "Space released for this day and time slot. Other faculties sharing this venue can now book it." };
}
