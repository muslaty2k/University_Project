import { all, get } from "./db";

export interface VenueSlotOption {
  venueId: number;
  venueCode: string;
  venueName: string;
  capacity: number;
  source: "own" | "released";
}

/**
 * Venues a faculty may book for a given exam day + time slot:
 *  - venues DAP allocated (locked) to this faculty for the period, that are
 *    not already booked by another exam at that day+slot, and
 *  - venues allocated to a DIFFERENT faculty that shares the same venue but
 *    was explicitly released for this day+slot (rule 6).
 * A venue can only host one exam per day+slot (venue conflict prevention).
 */
export function listAvailableVenues(
  facultyId: number,
  periodId: number,
  examDayId: number,
  timeSlotId: number
): VenueSlotOption[] {
  const bookedVenueIds = new Set(
    all<{ venue_id: number }>(
      `SELECT ev.venue_id FROM exam_venues ev
       JOIN exams e ON e.id = ev.exam_id
       WHERE e.exam_day_id = ? AND e.time_slot_id = ? AND e.status != 'cancelled'`,
      [examDayId, timeSlotId]
    ).map((r) => r.venue_id)
  );

  const own = all<{ id: number; venue_id: number; capacity_allocated: number; code: string; name: string }>(
    `SELECT va.id, va.venue_id, va.capacity_allocated, v.code, v.name
     FROM venue_allocations va JOIN venues v ON v.id = va.venue_id
     WHERE va.faculty_id = ? AND va.period_id = ? AND v.active = 1`,
    [facultyId, periodId]
  );

  const released = all<{ venue_id: number; capacity_allocated: number; code: string; name: string }>(
    `SELECT va.venue_id, va.capacity_allocated, v.code, v.name
     FROM venue_releases vr
     JOIN venue_allocations va ON va.id = vr.venue_allocation_id
     JOIN venues v ON v.id = va.venue_id
     WHERE vr.exam_day_id = ? AND vr.time_slot_id = ? AND va.period_id = ?
       AND va.faculty_id != ? AND v.active = 1`,
    [examDayId, timeSlotId, periodId, facultyId]
  );

  const options: VenueSlotOption[] = [];
  const seen = new Set<number>();
  for (const o of own) {
    if (bookedVenueIds.has(o.venue_id) || seen.has(o.venue_id)) continue;
    options.push({ venueId: o.venue_id, venueCode: o.code, venueName: o.name, capacity: o.capacity_allocated, source: "own" });
    seen.add(o.venue_id);
  }
  for (const r of released) {
    if (bookedVenueIds.has(r.venue_id) || seen.has(r.venue_id)) continue;
    options.push({ venueId: r.venue_id, venueCode: r.code, venueName: r.name, capacity: r.capacity_allocated, source: "released" });
    seen.add(r.venue_id);
  }
  // Largest capacity first for efficient greedy allocation.
  return options.sort((a, b) => b.capacity - a.capacity);
}

export interface AllocationPlanItem {
  venueId: number;
  venueCode: string;
  venueName: string;
  capacityAllocated: number;
}

export interface AllocationPlan {
  ok: boolean;
  plan: AllocationPlanItem[];
  totalAllocated: number;
  shortfall: number;
}

/** Greedy smart-recommendation: fill the largest available venues first. */
export function planVenueAllocation(population: number, options: VenueSlotOption[]): AllocationPlan {
  const plan: AllocationPlanItem[] = [];
  let remaining = population;
  for (const opt of options) {
    if (remaining <= 0) break;
    const take = Math.min(opt.capacity, remaining);
    plan.push({ venueId: opt.venueId, venueCode: opt.venueCode, venueName: opt.venueName, capacityAllocated: take });
    remaining -= take;
  }
  return { ok: remaining <= 0, plan, totalAllocated: population - remaining, shortfall: Math.max(remaining, 0) };
}

/** An invigilator cannot supervise two exams in the same day+slot. */
export function invigilatorHasConflict(invigilatorId: number, examDayId: number, timeSlotId: number, excludeExamId?: number): boolean {
  const row = get<{ c: number }>(
    `SELECT COUNT(*) as c FROM exam_invigilators ei
     JOIN exams e ON e.id = ei.exam_id
     WHERE ei.invigilator_id = ? AND e.exam_day_id = ? AND e.time_slot_id = ? AND e.status != 'cancelled'
       AND (? IS NULL OR e.id != ?)`,
    [invigilatorId, examDayId, timeSlotId, excludeExamId ?? null, excludeExamId ?? null]
  );
  return (row?.c ?? 0) > 0;
}

export function isFridayBlocked(weekday: string, blockedOnFriday: number): boolean {
  return weekday === "Friday" && blockedOnFriday === 1;
}

export interface StudentConflict {
  courseCode: string;
  courseTitle: string;
  examDate: string;
  slotName: string;
  studentCount: number;
}

/**
 * A student cannot sit two examinations at the same day + time slot. Finds
 * every other already-scheduled exam in this period whose registered
 * students overlap with courseId's registered students at this day+slot.
 * Returns [] when no registrations exist for courseId (nothing to check).
 */
export function findStudentConflicts(
  courseId: number,
  periodId: number,
  examDayId: number,
  timeSlotId: number,
  excludeExamId?: number
): StudentConflict[] {
  return all<StudentConflict>(
    `SELECT c.course_code as courseCode, c.course_title as courseTitle,
            d.exam_date as examDate, ts.name as slotName,
            COUNT(DISTINCT cr.student_id) as studentCount
     FROM exams e
     JOIN courses c ON c.id = e.course_id
     JOIN exam_days d ON d.id = e.exam_day_id
     JOIN time_slots ts ON ts.id = e.time_slot_id
     JOIN course_registrations cr ON cr.course_id = e.course_id
       AND cr.student_id IN (SELECT student_id FROM course_registrations WHERE course_id = ?)
     WHERE e.exam_day_id = ? AND e.time_slot_id = ? AND e.period_id = ? AND e.status != 'cancelled'
       AND e.course_id != ?
       AND (? IS NULL OR e.id != ?)
     GROUP BY e.id
     HAVING studentCount > 0
     ORDER BY studentCount DESC`,
    [courseId, examDayId, timeSlotId, periodId, courseId, excludeExamId ?? null, excludeExamId ?? null]
  );
}
