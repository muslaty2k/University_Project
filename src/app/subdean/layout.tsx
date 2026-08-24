import AppShell from "@/components/AppShell";
import { guardRole } from "@/lib/guard";

export default async function SubDeanLayout({ children }: { children: React.ReactNode }) {
  const user = await guardRole("SUB_DEAN");
  return <AppShell user={user}>{children}</AppShell>;
}
