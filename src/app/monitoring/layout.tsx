import AppShell from "@/components/AppShell";
import { guardRole } from "@/lib/guard";

export default async function MonitoringLayout({ children }: { children: React.ReactNode }) {
  const user = await guardRole("MONITORING", "ACADEMIC_PLANNING", "REGISTRAR", "VC", "DVC", "DAP");
  return <AppShell user={user}>{children}</AppShell>;
}
