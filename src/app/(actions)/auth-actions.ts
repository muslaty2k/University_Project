"use server";

import { redirect } from "next/navigation";
import { get } from "@/lib/db";
import { createSessionCookie, destroySessionCookie, verifyPassword, type Role, type SessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { HOME_BY_ROLE } from "@/lib/nav";

export interface LoginState {
  error?: string;
}

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Enter your email and password." };

  const user = get<{
    id: number;
    name: string;
    email: string;
    password_hash: string;
    role: Role;
    faculty_id: number | null;
    is_active: number;
    must_change_password: number;
  }>("SELECT * FROM users WHERE email = ?", [email]);

  if (!user || !user.is_active) return { error: "Invalid email or password." };

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) return { error: "Invalid email or password." };

  const session: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    facultyId: user.faculty_id,
    mustChangePassword: !!user.must_change_password,
  };
  await createSessionCookie(session);
  logAudit(user.id, "LOGIN", "users", user.id);
  redirect(session.mustChangePassword ? "/change-password" : HOME_BY_ROLE[user.role]);
}

export async function logoutAction() {
  await destroySessionCookie();
  redirect("/login");
}
