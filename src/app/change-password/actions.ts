"use server";

import { redirect } from "next/navigation";
import { get, run } from "@/lib/db";
import { requireSession, verifyPassword, hashPassword, createSessionCookie } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { HOME_BY_ROLE } from "@/lib/nav";

export interface ChangePasswordState {
  error?: string;
}

export async function changePasswordAction(_prev: ChangePasswordState, formData: FormData): Promise<ChangePasswordState> {
  const session = await requireSession();
  const currentPassword = String(formData.get("current_password") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { error: "Fill in your current password and a new password twice." };
  }
  if (newPassword.length < 8) return { error: "New password must be at least 8 characters." };
  if (newPassword !== confirmPassword) return { error: "New password and confirmation do not match." };

  const user = get<{ id: number; password_hash: string }>("SELECT id, password_hash FROM users WHERE id = ?", [session.id]);
  if (!user) return { error: "Your session has expired. Please log in again." };

  const valid = await verifyPassword(currentPassword, user.password_hash);
  if (!valid) return { error: "Current password is incorrect." };

  const newHash = await hashPassword(newPassword);
  run("UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?", [newHash, session.id]);
  logAudit(session.id, "CHANGE_PASSWORD", "users", session.id);

  // Rebuild a clean session payload rather than spreading the decoded JWT —
  // it carries `exp`/`iat` claims that jwt.sign() rejects alongside expiresIn.
  await createSessionCookie({
    id: session.id,
    name: session.name,
    email: session.email,
    role: session.role,
    facultyId: session.facultyId,
    mustChangePassword: false,
  });
  redirect(HOME_BY_ROLE[session.role]);
}
