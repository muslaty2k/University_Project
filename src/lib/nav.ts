import type { Role } from "./auth";

export interface NavLink {
  href: string;
  label: string;
}

export const NAV_BY_ROLE: Record<Role, NavLink[]> = {
  DAP: [
    { href: "/dap", label: "Dashboard" },
    { href: "/dap/users", label: "Onboard Staff" },
    { href: "/dap/periods", label: "Dates & Periods" },
    { href: "/dap/venues", label: "Venues & Allocation" },
    { href: "/dap/courses", label: "Course Master Data" },
    { href: "/dap/requests", label: "Course Requests" },
    { href: "/dap/audit", label: "Audit Trail" },
    { href: "/monitoring", label: "Monitoring" },
  ],
  SUB_DEAN: [
    { href: "/subdean", label: "Dashboard" },
    { href: "/subdean/venues", label: "My Venues" },
    { href: "/subdean/schedule", label: "Schedule Exams" },
    { href: "/subdean/invigilators", label: "Invigilators" },
    { href: "/subdean/request-course", label: "Request Course" },
  ],
  MONITORING: [{ href: "/monitoring", label: "Command Centre" }],
  ACADEMIC_PLANNING: [{ href: "/monitoring", label: "Command Centre" }],
  REGISTRAR: [{ href: "/monitoring", label: "Command Centre" }],
  VC: [{ href: "/monitoring", label: "Command Centre" }],
  DVC: [{ href: "/monitoring", label: "Command Centre" }],
};

export const HOME_BY_ROLE: Record<Role, string> = {
  DAP: "/dap",
  SUB_DEAN: "/subdean",
  MONITORING: "/monitoring",
  ACADEMIC_PLANNING: "/monitoring",
  REGISTRAR: "/monitoring",
  VC: "/monitoring",
  DVC: "/monitoring",
};
