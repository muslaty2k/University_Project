import AppShell from "@/components/AppShell";
import { guardRole } from "@/lib/guard";

export default async function DapLayout({ children }: { children: React.ReactNode }) {
  const user = await guardRole("DAP");
  return <AppShell user={user}>{children}</AppShell>;
}
