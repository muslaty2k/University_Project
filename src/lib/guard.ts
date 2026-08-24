import { redirect } from "next/navigation";
import { getSession, type Role, type SessionUser } from "./auth";

export async function guardRole(...roles: Role[]): Promise<SessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!roles.includes(session.role)) redirect("/login");
  return session;
}
