"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { logAudit, notify } from "@/lib/audit";

export interface VenueState {
  error?: string;
  success?: string;
}

export async function createVenueAction(_prev: VenueState, formData: FormData): Promise<VenueState> {
  const dap = await guardRole("DAP");
  const name = String(formData.get("name") ?? "").trim();
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const building = String(formData.get("building") ?? "").trim();
  const capacity = Number(formData.get("capacity"));

  if (!name || !code || !capacity || capacity <= 0) return { error: "Name, code and a positive capacity are required." };
  const existing = get("SELECT id FROM venues WHERE code = ?", [code]);
  if (existing) return { error: "A venue with this code already exists." };

  const result = run(`INSERT INTO venues (name, code, building, capacity) VALUES (?, ?, ?, ?)`, [name, code, building, capacity]);
  logAudit(dap.id, "CREATE_VENUE", "venues", result.lastInsertRowid, null, { name, code, capacity });
  revalidatePath("/dap/venues");
  return { success: `Venue "${name}" (capacity ${capacity}) created.` };
}

export async function allocateVenueAction(_prev: VenueState, formData: FormData): Promise<VenueState> {
  const dap = await guardRole("DAP");
  const venueId = Number(formData.get("venue_id"));
  const facultyId = Number(formData.get("faculty_id"));
  const periodId = Number(formData.get("period_id"));
  const capacity = Number(formData.get("capacity_allocated"));

  if (!venueId || !facultyId || !periodId || !capacity || capacity <= 0) {
    return { error: "Select venue, faculty, examination period and a positive capacity." };
  }

  const venue = get<{ capacity: number; name: string }>("SELECT capacity, name FROM venues WHERE id = ?", [venueId]);
  if (!venue) return { error: "Venue not found." };

  const alreadyAllocated =
    get<{ total: number }>(
      `SELECT COALESCE(SUM(capacity_allocated),0) total FROM venue_allocations WHERE venue_id = ? AND period_id = ? AND faculty_id != ?`,
      [venueId, periodId, facultyId]
    )?.total ?? 0;

  if (alreadyAllocated + capacity > venue.capacity) {
    return {
      error: `Cannot allocate ${capacity} seats — ${alreadyAllocated} of ${venue.capacity} seats at ${venue.name} are already allocated to other faculties for this period.`,
    };
  }

  const existing = get<{ id: number }>("SELECT id FROM venue_allocations WHERE venue_id = ? AND faculty_id = ? AND period_id = ?", [
    venueId,
    facultyId,
    periodId,
  ]);
  if (existing) {
    run("UPDATE venue_allocations SET capacity_allocated = ?, allocated_by = ?, locked = 1 WHERE id = ?", [capacity, dap.id, existing.id]);
  } else {
    run(
      `INSERT INTO venue_allocations (venue_id, faculty_id, period_id, capacity_allocated, allocated_by, locked) VALUES (?, ?, ?, ?, ?, 1)`,
      [venueId, facultyId, periodId, capacity, dap.id]
    );
  }

  const subDean = get<{ id: number }>("SELECT id FROM users WHERE faculty_id = ? AND role = 'SUB_DEAN'", [facultyId]);
  if (subDean) {
    notify(
      subDean.id,
      `${venue.name} (${capacity} seats) has been allocated and locked to your faculty for this examination period.`,
      "allocation",
      "/subdean/venues"
    );
  }

  logAudit(dap.id, "ALLOCATE_VENUE", "venue_allocations", venueId, null, { facultyId, periodId, capacity });
  revalidatePath("/dap/venues");
  return { success: `${venue.name} allocated (${capacity} seats, locked) for the selected faculty.` };
}
