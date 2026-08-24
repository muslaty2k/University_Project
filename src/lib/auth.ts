import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { get } from "./db";

export type Role =
  | "DAP"
  | "SUB_DEAN"
  | "MONITORING"
  | "ACADEMIC_PLANNING"
  | "REGISTRAR"
  | "VC"
  | "DVC";

export const ROLE_LABELS: Record<Role, string> = {
  DAP: "Director, Academic Planning",
  SUB_DEAN: "Sub-Dean",
  MONITORING: "Monitoring Team",
  ACADEMIC_PLANNING: "Academic Planning Staff",
  REGISTRAR: "Registrar",
  VC: "Vice-Chancellor",
  DVC: "Deputy Vice-Chancellor",
};

// Roles that can view (but not edit) every faculty's data across the university.
export const UNIVERSITY_WIDE_VIEW_ROLES: Role[] = [
  "MONITORING",
  "ACADEMIC_PLANNING",
  "REGISTRAR",
  "VC",
  "DVC",
];

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  facultyId: number | null;
  mustChangePassword: boolean;
}

const COOKIE_NAME = "exam_session";
const SECRET = process.env.AUTH_SECRET ?? "dev-only-insecure-secret";

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signSession(user: SessionUser): string {
  return jwt.sign(user, SECRET, { expiresIn: "12h" });
}

export async function createSessionCookie(user: SessionUser) {
  const token = signSession(user);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function destroySessionCookie() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, SECRET) as SessionUser;
    // Re-confirm the account is still active on every request.
    const row = get<{ is_active: number }>("SELECT is_active FROM users WHERE id = ?", [decoded.id]);
    if (!row || !row.is_active) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function requireSession(): Promise<SessionUser> {
  const session = await getSession();
  if (!session) throw new Error("UNAUTHENTICATED");
  return session;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const session = await requireSession();
  if (!roles.includes(session.role)) throw new Error("FORBIDDEN");
  return session;
}
