"use client";

import { useState } from "react";

interface Notification {
  id: number;
  message: string;
  is_read: number;
  created_at: string;
  link: string | null;
}

export default function NotificationBell({ notifications }: { notifications: Notification[] }) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
        aria-label="Notifications"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-5 h-5">
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-lg z-20">
          <div className="px-4 py-2 border-b border-slate-100 text-sm font-semibold text-slate-700">Notifications</div>
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 && <p className="px-4 py-6 text-sm text-slate-400 text-center">No notifications yet.</p>}
            {notifications.map((n) => (
              <div key={n.id} className={`px-4 py-3 text-sm ${n.is_read ? "text-slate-500" : "text-slate-800 bg-blue-50/50"}`}>
                <p>{n.message}</p>
                <p className="text-xs text-slate-400 mt-1">{n.created_at}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
