import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { HOME_BY_ROLE } from "@/lib/nav";

export default async function Home() {
  const session = await getSession();
  redirect(session ? HOME_BY_ROLE[session.role] : "/login");
}
