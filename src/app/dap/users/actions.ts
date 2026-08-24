"use server";

import { revalidatePath } from "next/cache";
import { get, run } from "@/lib/db";
import { guardRole } from "@/lib/guard";
import { hashPassword, type Role } from "@/lib/auth";
import { logAudit, notify } from "@/lib/audit";

export interface OnboardState {
  error?: string;
  success?: string;
  generatedPassword?: string;
}

const ONBOARDABLE_ROLES: Role[] = ["SUB_DEAN", "MONITORING", "ACADEMIC_PLANNING", "REGISTRAR", "VC", "DVC"];

function randomPassword() {
  return Math.random().toString(36).slice(-6) + Math.floor(Math.random() * 100);
}

export async function onboardUserAction(_prev: OnboardState, formData: FormData): Promise<OnboardState> {
  const dap = await guardRole("DAP");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "") as Role;
  const facultyId = formData.get("faculty_id") ? Number(formData.get("faculty_id")) : null;

  if (!name || !email || !role) return { error: "Name, email and role are required." };
  if (!ONBOARDABLE_ROLES.includes(role)) return { error: "Invalid role." };
  if (role === "SUB_DEAN" && !facultyId) return { error: "Select the faculty this Sub-Dean will represent." };

  const existing = get("SELECT id FROM users WHERE email = ?", [email]);
  if (existing) return { error: "A user with this email already exists." };

  const tempPassword = randomPassword();
  const hash = await hashPassword(tempPassword);
  const result = run(
    `INSERT INTO users (name, email, password_hash, role, faculty_id, must_change_password) VALUES (?, ?, ?, ?, ?, 1)`,
    [name, email, hash, role, role === "SUB_DEAN" ? facultyId : null]
  );

  logAudit(dap.id, "ONBOARD_USER", "users", result.lastInsertRowid, null, { name, email, role });
  notify(Number(result.lastInsertRowid), `You have been onboarded as ${role.replace("_", " ")} on the University Examination Timetable System. Use your email and the temporary password shared with you to log in.`, "account");

  revalidatePath("/dap/users");
  return { success: `${name} onboarded successfully as ${role.replace("_", " ")}.`, generatedPassword: tempPassword };
}

export async function toggleUserActiveAction(userId: number) {
  const dap = await guardRole("DAP");
  const user = get<{ is_active: number; name: string }>("SELECT is_active, name FROM users WHERE id = ?", [userId]);
  if (!user) return;
  const next = user.is_active ? 0 : 1;
  run("UPDATE users SET is_active = ? WHERE id = ?", [next, userId]);
  logAudit(dap.id, next ? "ACTIVATE_USER" : "DEACTIVATE_USER", "users", userId, { is_active: user.is_active }, { is_active: next });
  revalidatePath("/dap/users");
}
