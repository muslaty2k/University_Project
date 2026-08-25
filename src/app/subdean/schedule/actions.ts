"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { get, run, tx } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";
import { listAvailableVenues, isFridayBlocked, findStudentConflicts } from "@/lib/scheduling";

export interface ScheduleState {
  error?: string;
  success?: string;
}

export async function scheduleExamAction(_prev: ScheduleState, formData: FormData): Promise<ScheduleState> {
  const user = await guardRole("SUB_DEAN");
  const facultyId = user.facultyId!;
  const courseId = Number(formData.get("course_id"));
  const periodId = Number(formData.get("period_id"));
  const examDayId = Number(formData.get("exam_day_id"));
  const timeSlotId = Number(formData.get("time_slot_id"));
  const expectedPopulation = Number(formData.get("expected_population"));
  const venuesJson = String(formData.get("venues_json") ?? "[]");

  if (!courseId || !periodId || !examDayId || !timeSlotId || !expectedPopulation) {
    return { error: "Select course, day, time slot and confirm expected population." };
  }

  let venuePlan: { venueId: number; capacityAllocated: number }[];
  try {
    venuePlan = JSON.parse(venuesJson);
  } catch {
    return { error: "Invalid venue plan." };
  }
  if (!venuePlan.length) return { error: "No venue allocation plan available for this population — capacity exceeded." };

  const course = get<{ course_code: string; faculty_id: number }>("SELECT course_code, faculty_id FROM courses WHERE id = ?", [courseId]);
  if (!course || course.faculty_id !== facultyId) return { error: "Course not found for your faculty." };

  // Course conflict: cannot schedule the same course twice in the same period.
  const dup = get("SELECT id FROM exams WHERE course_id = ? AND period_id = ? AND status != 'cancelled'", [courseId, periodId]);
  if (dup) return { error: `${course.course_code} is already scheduled in this examination period.` };

  const day = get<{ weekday: string }>("SELECT weekday FROM exam_days WHERE id = ?", [examDayId]);
  const slot = get<{ blocked_on_friday: number; active: number }>("SELECT blocked_on_friday, active FROM time_slots WHERE id = ?", [timeSlotId]);
  if (!day || !slot) return { error: "Invalid day or time slot." };
  if (!slot.active) return { error: "This time slot is not active." };
  if (isFridayBlocked(day.weekday, slot.blocked_on_friday)) {
    return { error: "No examinations may be scheduled on Friday afternoon (Jumu'ah prayer)." };
  }

  // Student conflict: cannot schedule a course whose registered students already
  // have another examination at this exact day + time slot in this period.
  const studentConflicts = findStudentConflicts(courseId, periodId, examDayId, timeSlotId);
  if (studentConflicts.length > 0) {
    const summary = studentConflicts.map((c) => `${c.courseCode} (${c.examDate} ${c.slotName})`).join(", ");
    return { error: `🔴 CONFLICT DETECTED — students registered for ${course.course_code} are already sitting: ${summary}. Reschedule one examination.` };
  }

  // Re-validate venue availability at submit time to prevent race conditions (venue conflict prevention).
  const available = listAvailableVenues(facultyId, periodId, examDayId, timeSlotId);
  const availableById = new Map(available.map((v) => [v.venueId, v]));
  let totalPlanned = 0;
  for (const item of venuePlan) {
    const opt = availableById.get(item.venueId);
    if (!opt || item.capacityAllocated > opt.capacity) {
      return { error: "Venue availability changed since you built this plan. Please refresh and try again." };
    }
    totalPlanned += item.capacityAllocated;
  }
  if (totalPlanned < expectedPopulation) {
    return { error: "VENUE CAPACITY EXCEEDED — administrative action required. Ask the Director, Academic Planning for an additional venue." };
  }

  tx(() => {
    const examResult = run(
      `INSERT INTO exams (course_id, period_id, exam_day_id, time_slot_id, faculty_id, expected_population, status, scheduled_by)
       VALUES (?, ?, ?, ?, ?, ?, 'scheduled', ?)`,
      [courseId, periodId, examDayId, timeSlotId, facultyId, expectedPopulation, user.id]
    );
    const examId = Number(examResult.lastInsertRowid);
    for (const item of venuePlan) {
      const allocRow = get<{ id: number }>(
        "SELECT id FROM venue_allocations WHERE venue_id = ? AND period_id = ? AND faculty_id = ?",
        [item.venueId, periodId, facultyId]
      );
      run(`INSERT INTO exam_venues (exam_id, venue_id, venue_allocation_id, capacity_allocated) VALUES (?, ?, ?, ?)`, [
        examId,
        item.venueId,
        allocRow?.id ?? null,
        item.capacityAllocated,
      ]);
    }
    logAudit(user.id, "SCHEDULE_EXAM", "exams", examId, null, { courseId, examDayId, timeSlotId, venuePlan });
  });

  revalidatePath("/subdean/schedule");
  revalidatePath("/subdean");
  // Redirect (rather than returning success state) so the confirmation survives:
  // once scheduled, this course drops out of the "unscheduled" list and the
  // recommendation panel that held the useActionState success message would
  // otherwise unmount along with it.
  redirect(
    `/subdean/schedule?period=${periodId}&scheduled=${encodeURIComponent(course.course_code)}&count=${expectedPopulation}&venues=${venuePlan.length}`
  );
}
