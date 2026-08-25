import Link from "next/link";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth";
import { NAV_BY_ROLE } from "@/lib/nav";
import { all } from "@/lib/db";
import { logoutAction } from "@/app/(actions)/auth-actions";
import NotificationBell from "./NotificationBell";

export default function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const links = NAV_BY_ROLE[user.role];
  const notifications = all<{ id: number; message: string; is_read: number; created_at: string; link: string | null }>(
    `SELECT id, message, is_read, created_at, link FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8`,
    [user.id]
  );

  return (
    <div className="min-h-screen flex">
      <aside className="w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col">
        <div className="px-5 py-5 border-b border-slate-800">
          <p className="text-sm font-semibold tracking-wide text-slate-300">UNIVERSITY EXAMS</p>
          <p className="text-xs text-slate-400 mt-0.5">Timetable & Monitoring System</p>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="block rounded-md px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="px-3 py-4 border-t border-slate-800">
          <Link href="/portal" className="block rounded-md px-3 py-2 text-sm text-slate-400 hover:bg-slate-800 hover:text-white">
            Public Timetable Portal ↗
          </Link>
        </div>
      </aside>
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-6">
          <div>
            <p className="text-sm font-semibold text-slate-800">{user.name}</p>
            <p className="text-xs text-slate-500">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="flex items-center gap-4">
            <NotificationBell notifications={notifications} />
            <Link href="/change-password" className="text-sm font-medium text-slate-600 hover:text-slate-900">
              Change Password
            </Link>
            <form action={logoutAction}>
              <button className="text-sm font-medium text-slate-600 hover:text-red-600 cursor-pointer">Log out</button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
