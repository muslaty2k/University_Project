"use server";

import { revalidatePath } from "next/cache";
import { run, tx } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit } from "@/lib/audit";

export interface PeriodState {
  error?: string;
  success?: string;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export async function createPeriodAction(_prev: PeriodState, formData: FormData): Promise<PeriodState> {
  const dap = await guardRole("DAP");
  const session = String(formData.get("session") ?? "").trim();
  const semester = String(formData.get("semester") ?? "");
  const startDate = String(formData.get("start_date") ?? "");
  const endDate = String(formData.get("end_date") ?? "");
  const includeSaturday = formData.get("include_saturday") === "on";

  if (!session || !semester || !startDate || !endDate) return { error: "All fields are required." };
  if (new Date(endDate) < new Date(startDate)) return { error: "End date must be after start date." };

  const spanDays = Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1;
  if (spanDays > 40) return { error: "Examination period is too long (max 40 calendar days)." };

  tx(() => {
    const periodResult = run(
      `INSERT INTO exam_periods (session, semester, start_date, end_date, status, created_by) VALUES (?, ?, ?, ?, 'draft', ?)`,
      [session, semester, startDate, endDate]
    );
    const periodId = Number(periodResult.lastInsertRowid);

    let dayNumber = 1;
    for (let i = 0; i < spanDays; i++) {
      const date = addDays(startDate, i);
      const weekday = WEEKDAYS[new Date(date + "T00:00:00Z").getUTCDay()];
      if (weekday === "Sunday") continue;
      if (weekday === "Saturday" && !includeSaturday) continue;
      run(`INSERT INTO exam_days (period_id, day_number, exam_date, weekday) VALUES (?, ?, ?, ?)`, [
        periodId,
        dayNumber,
        date,
        weekday,
      ]);
      dayNumber++;
    }

    const defaultSlots = [
      { name: "Morning", start: "08:30", end: "11:30", blocked: 0, order: 1 },
      { name: "Afternoon", start: "13:30", end: "15:30", blocked: 1, order: 2 },
      { name: "Evening", start: "16:30", end: "18:30", blocked: 0, order: 3 },
    ];
    for (const s of defaultSlots) {
      run(
        `INSERT INTO time_slots (period_id, name, start_time, end_time, blocked_on_friday, active, sort_order) VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [periodId, s.name, s.start, s.end, s.blocked, s.order]
      );
    }

    logAudit(dap.id, "CREATE_EXAM_PERIOD", "exam_periods", periodId, null, { session, semester, startDate, endDate, dayNumber: dayNumber - 1 });
  });

  revalidatePath("/dap/periods");
  return { success: `Examination period created with ${spanDays} calendar days and default Morning/Afternoon/Evening time slots.` };
}

export async function addTimeSlotAction(formData: FormData) {
  const dap = await guardRole("DAP");
  const periodId = Number(formData.get("period_id"));
  const name = String(formData.get("name") ?? "").trim();
  const start = String(formData.get("start_time") ?? "");
  const end = String(formData.get("end_time") ?? "");
  const blocked = formData.get("blocked_on_friday") === "on" ? 1 : 0;
  if (!periodId || !name || !start || !end) return;

  const result = run(
    `INSERT INTO time_slots (period_id, name, start_time, end_time, blocked_on_friday, active, sort_order) VALUES (?, ?, ?, ?, ?, 1, 99)`,
    [periodId, name, start, end, blocked]
  );
  logAudit(dap.id, "ADD_TIME_SLOT", "time_slots", result.lastInsertRowid, null, { name, start, end });
  revalidatePath("/dap/periods");
}

export async function toggleSlotActiveAction(slotId: number) {
  const dap = await guardRole("DAP");
  run(`UPDATE time_slots SET active = NOT active WHERE id = ?`, [slotId]);
  logAudit(dap.id, "TOGGLE_TIME_SLOT", "time_slots", slotId);
  revalidatePath("/dap/periods");
}

export async function publishPeriodAction(periodId: number) {
  const dap = await guardRole("DAP");
  run(`UPDATE exam_periods SET status = 'published' WHERE id = ?`, [periodId]);
  logAudit(dap.id, "PUBLISH_TIMETABLE", "exam_periods", periodId, null, { status: "published" });
  revalidatePath("/dap/periods");
}
