# University Examination Timetable & Monitoring System — Prototype

A working prototype of the exam-timetable/venue-allocation/monitoring platform described in the
project brief, scoped to the core workflow the Directorate of Academic Planning (DAP) actually
asked for:

> DAP onboards Sub-Deans, Monitoring Team, Academic Planning staff, Registrar, VC and DVC → DAP
> sets the date period, examination days and time slots → DAP sets venues, capacities and locks
> allocated space to each Sub-Dean → Sub-Deans schedule their faculty's courses into that locked
> space with automatic multi-venue capacity splitting and conflict detection → invigilators are
> assigned with double-booking prevention → a Monitoring Team tracks invigilator attendance and
> question-paper status in real time → DAP publishes the approved timetable to a public,
> unauthenticated search portal and a small REST API.

This is a genuine full-stack application (not a static mockup): every dashboard, form and report
reads from and writes to one SQLite database, which is the single source of truth.

## Quick start

```bash
npm install
npm run db:seed   # creates data/exam.db and fills it with demo faculties, courses, venues, users
npm run dev        # http://localhost:3000
```

`.env.local` already contains an auto-generated `AUTH_SECRET` for local use — replace it before
any real deployment (see **Security notes** below).

### Demo logins

Every seeded account uses the password `Passw0rd!`. Every account is flagged
`must_change_password`, so the first login redirects straight to `/change-password` before
reaching any dashboard — use the same password as "current" and pick a new one to continue.

| Role | Email |
|---|---|
| Director, Academic Planning (DAP) | `dap@university.edu.ng` |
| Sub-Dean, Faculty of Natural & Applied Sciences | `subdean.nas@university.edu.ng` |
| Sub-Dean, Faculty of Management Sciences | `subdean.mgs@university.edu.ng` |
| Sub-Dean, Faculty of Arts | `subdean.art@university.edu.ng` |
| Sub-Dean, Faculty of Social Sciences | `subdean.sos@university.edu.ng` |
| Sub-Dean, Faculty of Engineering | `subdean.eng@university.edu.ng` |
| Monitoring Team | `monitoring@university.edu.ng` |
| Academic Planning staff | `planning@university.edu.ng` |
| Registrar | `registrar@university.edu.ng` |
| Vice-Chancellor | `vc@university.edu.ng` |
| Deputy Vice-Chancellor | `dvc@university.edu.ng` |

The public timetable portal (`/portal`) needs no login, but shows nothing until a DAP user
publishes an examination period from **Dates & Periods**.

### Suggested first walkthrough

1. Log in as **DAP** → *Dates & Periods* → create an examination period (auto-generates the
   examination days and default Morning/Afternoon/Evening time slots, with Friday afternoon
   pre-blocked for Jumu'ah).
2. **DAP** → *Venues & Allocation* → allocate a venue and capacity to a faculty (this locks it to
   that Sub-Dean and sends them a notification).
3. **DAP** → *Course Master Data* → import courses from Excel (`/course-import-template.xlsx` has
   the expected columns) — or just use the ~130 demo courses already seeded.
4. Log in as a **Sub-Dean** → *Schedule Exams* → pick a course, day and time slot. The system
   computes the smart venue-allocation recommendation automatically (splitting a course across
   multiple venues if one room isn't big enough) and flags `VENUE CAPACITY EXCEEDED` if nothing
   fits.
5. **Sub-Dean** → *Invigilators* → add invigilators and assign them (double-booking across a
   day/slot is blocked with a conflict message).
6. Log in as **Monitoring Team** → *Command Centre* → mark invigilator attendance and progress
   question papers through pending → submitted → verified → printed → delivered → received.
7. Back as **DAP** → *Dates & Periods* → **Publish Timetable** (blocked while critical venue-
   capacity or student-conflict errors remain). Once published, visit `/portal` with no login to
   search it — by course/faculty/date, or by a seeded student's matriculation number (e.g.
   `PHY/25/0001`, format `DEPTCODE/ADMISSIONYEAR/SEQ`) to see that student's personal timetable.

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind 4.** Almost every mutation is a Server Action
  (`"use server"`) called directly from a form via `useActionState`, so there's very little
  hand-written client-side data fetching.
- **SQLite via Node's built-in `node:sqlite`** (`src/lib/db`) — no native module compilation and
  no external binary download, which also means it "just works" in network-restricted
  environments. One file, `data/exam.db`, is the single source of truth every dashboard, the
  public portal and the REST API all read from.
  - `node:sqlite` doesn't reliably flush writes to disk until the connection closes, so
    `src/lib/db/index.ts` registers process-exit handlers, and `src/lib/seed.ts` closes its
    connection explicitly — see the comments there if you ever see a script "succeed" but leave
    an empty `data/exam.db`.
- **Auth** is a small hand-rolled cookie session (`src/lib/auth.ts`): bcrypt password hashes, a
  signed JWT in an httpOnly cookie, role-based guards (`src/lib/guard.ts`) on every route group's
  `layout.tsx`.
- **Smart engine** (`src/lib/scheduling.ts`): venue-availability lookup (locked allocations +
  explicitly released slots), a greedy multi-venue capacity planner, invigilator double-booking
  detection, and student-conflict detection (any two exams at the same day+slot that share a
  registered student, via `course_registrations`). These are plain functions, unit-testable in
  isolation from the UI.
- **Audit trail & notifications** (`src/lib/audit.ts`): every mutating action writes an
  `audit_logs` row (who/what/before/after) and, where relevant, an in-app `notifications` row.
- **Public API** — `GET /api/timetable`, `GET /api/timetable/faculty/[facultyId]`,
  `GET /api/courses`, `GET /api/venues` — all read-only, all scoped to published data only.

Full schema: `src/lib/db/schema.sql`. Demo data generator: `src/lib/seed.ts`.

## What's implemented

- Role-based accounts for DAP, Sub-Dean, Monitoring, Academic Planning, Registrar, VC, DVC, all
  onboarded exclusively by DAP.
- DAP-only control of examination date periods, examination days, and configurable time slots
  (including the Friday-Jumu'ah exception, editable rather than hardcoded).
- DAP-only venue creation and locked capacity allocation to faculties, with a notification to the
  Sub-Dean and a release mechanism so a faculty can hand an unused day/slot to another faculty
  sharing the same venue.
- Excel import of the course master list with per-row validation, duplicate detection (skipped,
  never silently overwritten) and an invalid-row report.
- Sub-Dean course requests for anything missing from the master list, with a DAP approval queue.
- Smart scheduling: automatic multi-venue capacity splitting, live re-validation against
  double-booking, course-conflict prevention (same course can't be scheduled twice in a period),
  and the Friday-afternoon block enforced server-side.
- Invigilator management with double-booking prevention across simultaneous exams.
- A monitoring command centre with filters, live status controls (exam status, question-paper
  pipeline, invigilator attendance) restricted to the Monitoring Team/DAP, and read-only access
  for Registrar/VC/DVC/Academic Planning.
- Draft → Published workflow with a pre-publish validation summary (critical vs warning counts)
  that blocks publication while critical venue-capacity problems remain.
- A public, unauthenticated timetable search portal with print support, plus a small REST API.
- A full audit trail visible to DAP.
- **Students & course registrations** — a `students`/`course_registrations` data model seeded
  per department+level cohort, giving real *student*-level conflict detection: scheduling a course
  is blocked (both in the UI and server-side) if its registered students are already sitting
  another examination at the same day + time slot, and the DAP dashboard and pre-publish validation
  both surface every such conflict as a critical error.
- The public portal supports searching by **matriculation number** ("Your Examination Timetable"),
  in addition to the course/faculty/date search.
- A dedicated **change-password** screen, enforced on first login for every seeded account
  (`must_change_password`), with a header link for voluntary later changes.
- **Incident reporting**: Monitoring/DAP can report an incident against any exam (severity +
  description) directly from the Command Centre, which flips the exam to `incident` status,
  notifies DAP and the faculty Sub-Dean, and lists it under Open Incidents until resolved.

## What's not built yet

The original brief (sections 1–41 of the "master prompt") describes a full enterprise SIS module.
This prototype deliberately covers the DAP → Sub-Dean → Monitoring loop end to end rather than
spreading effort thin across everything. Left for a follow-up pass, roughly in priority order:

- Smart **auto-scheduling** mode (the brief's "generate the whole timetable automatically" mode) —
  today scheduling is Sub-Dean-driven per course, with the smart engine handling venue allocation,
  student-conflict detection and invigilator conflict prevention for each one.
- Calendar/grid/faculty/venue/invigilator *timetable views* beyond the list views built so far.
- PDF/Excel report exports (the portal has browser print/"Save as PDF" today).
- Readiness checklists per exam (question paper verified, venue prepared, scripts collected, etc.)
  and richer monitoring analytics/charts.
- Rate limiting and token-based auth on the public API (currently open reads of published data
  only, no writes).
- iframe/embed packaging for the university website beyond linking directly to `/portal`.
- Excel/CSV import for students and course registrations (currently seeded only; course import is
  the only import flow wired to a UI).

## Deploying to Railway

This app persists to a local SQLite file (`data/exam.db`), so it needs a host with a persistent
disk rather than a stateless serverless platform. Railway fits that and deploys straight from
GitHub:

1. Push/merge this branch, then in Railway: **New Project → Deploy from GitHub repo** → select
   `University_Project`. Railway auto-detects the `railway.json` in this repo (Nixpacks builder,
   `npm run build`, and a start command that seeds demo data only on the very first boot).
2. **Add a Volume** to the service, mounted at `/data`.
3. Set two environment variables on the service:
   - `DATA_DIR=/data` — points the app's SQLite file at the mounted volume so it survives restarts
     and redeploys (without this it would default to an ephemeral path and reset every deploy).
   - `AUTH_SECRET=<a long random string>` — generate one with `openssl rand -base64 32`; the
     `.env.local` used for local dev is gitignored and never reaches Railway.
4. Deploy. Railway assigns the container a `PORT`; `next start` picks it up automatically. Once
   it's up, enable a public domain for the service under **Settings → Networking** to get a URL.
5. First boot seeds the demo faculties/courses/students/venues automatically (see `scripts/start.sh`)
   — log in as `dap@university.edu.ng` / `Passw0rd!` and change the password as prompted. Every
   redeploy after that reuses the same volume and skips reseeding, so real data is never wiped.

## Security notes for anyone taking this further

- Change `AUTH_SECRET` in `.env.local` before any real deployment, and put it in a proper secrets
  manager rather than a checked-in file.
- Every seeded account shares one password for demo convenience — do not ship that to real users.
- SQLite is fine for a single-server prototype; a real multi-faculty rollout across a semester
  should plan a migration path to Postgres if concurrent write volume grows.

## Testing

`smoke-test.mjs` is a Playwright script that logs in as each role and exercises the real flows
(onboarding, period/venue setup, smart scheduling, invigilator assignment, course requests,
publishing, monitoring status updates, the public portal and API) end to end against a running
server. It's how this build was verified — not a replacement for real unit/integration tests, but
a useful regression check. Playwright isn't a shipped dependency (to keep `npm install` light), so
install it locally first:

```bash
npm install -D playwright
npx playwright install chromium
npm run build && npm run start -- -p 3300 &
npm run db:seed
node smoke-test.mjs
```
