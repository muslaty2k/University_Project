/* Seed demo data: faculties, departments, programmes, courses, venues,
 * users (one per role), an exam period with days + time slots, venue
 * allocations, and invigilators. Run with `npm run db:seed`.
 */
import bcrypt from "bcryptjs";
import { db, run, get, all, tx } from "./db";

// Importing "./db" already opened a connection to data/exam.db and applied
// schema.sql (CREATE TABLE IF NOT EXISTS). Deleting the file from under an
// already-open handle would silently orphan it (writes go to an unlinked
// inode nothing else can see), so instead clear every table through the
// same open connection.
function reset() {
  db.exec("PRAGMA foreign_keys = OFF;");
  const tables = [
    "audit_logs",
    "notifications",
    "exam_incidents",
    "monitoring_logs",
    "exam_invigilators",
    "invigilators",
    "exam_venues",
    "exams",
    "venue_releases",
    "venue_allocations",
    "venues",
    "time_slots",
    "exam_days",
    "exam_periods",
    "course_requests",
    "course_registrations",
    "students",
    "courses",
    "programmes",
    "departments",
    "faculties",
    "users",
  ];
  for (const t of tables) db.exec(`DELETE FROM ${t};`);
  db.exec("DELETE FROM sqlite_sequence;");
  db.exec("PRAGMA foreign_keys = ON;");
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function addDays(dateStr: string, n: number) {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function main() {
  reset();
  // touch db to run schema (module import already opened + migrated it)
  void db;

  const PASSWORD = "Passw0rd!";
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  tx(() => {
    // ---------- Faculties / Departments / Programmes ----------
    const faculties = [
      { name: "Faculty of Natural and Applied Sciences", code: "NAS" },
      { name: "Faculty of Management Sciences", code: "MGS" },
      { name: "Faculty of Arts", code: "ART" },
      { name: "Faculty of Social Sciences", code: "SOS" },
      { name: "Faculty of Engineering", code: "ENG" },
    ];
    const facultyIds: Record<string, number> = {};
    for (const f of faculties) {
      const r = run("INSERT INTO faculties (name, code) VALUES (?, ?)", [f.name, f.code]);
      facultyIds[f.code] = Number(r.lastInsertRowid);
    }

    const deptsByFaculty: Record<string, { name: string; code: string }[]> = {
      NAS: [
        { name: "Physics", code: "PHY" },
        { name: "Chemistry", code: "CHE" },
        { name: "Mathematics", code: "MAT" },
      ],
      MGS: [
        { name: "Accounting", code: "ACC" },
        { name: "Business Administration", code: "BUS" },
      ],
      ART: [
        { name: "English", code: "ENG101" },
        { name: "History", code: "HIS" },
      ],
      SOS: [
        { name: "Economics", code: "ECO" },
        { name: "Political Science", code: "POL" },
      ],
      ENG: [
        { name: "Civil Engineering", code: "CVE" },
        { name: "Electrical Engineering", code: "EEE" },
      ],
    };

    const departmentIds: Record<string, number> = {};
    for (const [facCode, depts] of Object.entries(deptsByFaculty)) {
      for (const d of depts) {
        const r = run("INSERT INTO departments (faculty_id, name, code) VALUES (?, ?, ?)", [
          facultyIds[facCode],
          d.name,
          d.code,
        ]);
        departmentIds[d.code] = Number(r.lastInsertRowid);
      }
    }

    const programmeIds: Record<string, number> = {};
    for (const [deptCode, deptId] of Object.entries(departmentIds)) {
      const r = run("INSERT INTO programmes (department_id, name, code) VALUES (?, ?, ?)", [
        deptId,
        `B.Sc. ${deptCode}`,
        `${deptCode}-BSC`,
      ]);
      programmeIds[deptCode] = Number(r.lastInsertRowid);
    }

    // ---------- Courses ----------
    const facultyOfDept: Record<string, string> = {};
    for (const [facCode, depts] of Object.entries(deptsByFaculty)) {
      for (const d of depts) facultyOfDept[d.code] = facCode;
    }
    let seedRand = 42;
    const rand = () => {
      seedRand = (seedRand * 1103515245 + 12345) % 2147483648;
      return seedRand / 2147483648;
    };
    let courseCount = 0;
    interface CourseSeed { id: number; deptCode: string; level: number; semester: string; population: number }
    const courseSeeds: CourseSeed[] = [];
    for (const [deptCode, deptId] of Object.entries(departmentIds)) {
      const facCode = facultyOfDept[deptCode];
      for (let level = 1; level <= 4; level++) {
        for (let n = 1; n <= 3; n++) {
          const code = `${deptCode}${level}0${n}`;
          const population = 30 + Math.floor(rand() * 290);
          const status = rand() > 0.35 ? "Core" : "Elective";
          const semester = n % 2 === 0 ? "Rain" : "Harmattan";
          const r = run(
            `INSERT INTO courses (faculty_id, department_id, programme_id, course_code, course_title, course_credit, course_unit, course_status, semester, population, session, source)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'import')`,
            [
              facultyIds[facCode],
              deptId,
              programmeIds[deptCode],
              code,
              `${deptCode} ${level * 100} Level Course ${n}`,
              3,
              3,
              status,
              semester,
              population,
              "2025/2026",
            ]
          );
          courseSeeds.push({ id: Number(r.lastInsertRowid), deptCode, level, semester, population });
          courseCount++;
        }
      }
    }

    // ---------- Students & Course Registrations ----------
    // The ground truth for real student-level conflict detection: each cohort
    // (department + level) is registered for its Harmattan courses, so two
    // Harmattan courses in the same cohort share registered students — exactly
    // what the smart engine must catch if a Sub-Dean schedules them head-to-head.
    const COHORT_SIZE = 120;
    let studentCount = 0;
    let registrationCount = 0;
    for (const [deptCode, deptId] of Object.entries(departmentIds)) {
      const facCode = facultyOfDept[deptCode];
      for (let level = 1; level <= 4; level++) {
        const admissionYear = ((2026 - level) % 100).toString().padStart(2, "0");
        const cohortStudentIds: number[] = [];
        for (let i = 1; i <= COHORT_SIZE; i++) {
          const matricNo = `${deptCode}/${admissionYear}/${String(i).padStart(4, "0")}`;
          const name = `${deptCode} Level ${level * 100} Student ${i}`;
          const r = run(
            `INSERT INTO students (matric_no, name, faculty_id, department_id, programme_id, level, session) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [matricNo, name, facultyIds[facCode], deptId, programmeIds[deptCode], level, "2025/2026"]
          );
          cohortStudentIds.push(Number(r.lastInsertRowid));
          studentCount++;
        }
        const levelCourses = courseSeeds.filter((c) => c.deptCode === deptCode && c.level === level && c.semester === "Harmattan");
        for (const course of levelCourses) {
          const take = Math.min(course.population, cohortStudentIds.length);
          for (let i = 0; i < take; i++) {
            run(`INSERT INTO course_registrations (student_id, course_id, session, semester) VALUES (?, ?, ?, ?)`, [
              cohortStudentIds[i],
              course.id,
              "2025/2026",
              "Harmattan",
            ]);
            registrationCount++;
          }
        }
      }
    }

    // ---------- Users ----------
    function addUser(name: string, email: string, role: string, facultyId: number | null) {
      const r = run(
        `INSERT INTO users (name, email, password_hash, role, faculty_id, must_change_password) VALUES (?, ?, ?, ?, ?, 1)`,
        [name, email, passwordHash, role, facultyId]
      );
      return Number(r.lastInsertRowid);
    }

    const dapId = addUser("Dr. Mustapha (Director, Academic Planning)", "dap@university.edu.ng", "DAP", null);
    addUser("Academic Planning Officer", "planning@university.edu.ng", "ACADEMIC_PLANNING", null);
    addUser("The Registrar", "registrar@university.edu.ng", "REGISTRAR", null);
    addUser("Vice-Chancellor", "vc@university.edu.ng", "VC", null);
    addUser("Deputy Vice-Chancellor", "dvc@university.edu.ng", "DVC", null);
    addUser("Monitoring Team Lead", "monitoring@university.edu.ng", "MONITORING", null);

    const subDeanEmails: Record<string, number> = {};
    for (const f of faculties) {
      const email = `subdean.${f.code.toLowerCase()}@university.edu.ng`;
      const id = addUser(`Sub-Dean, ${f.name}`, email, "SUB_DEAN", facultyIds[f.code]);
      subDeanEmails[f.code] = id;
    }

    // ---------- Exam period, days, time slots ----------
    const periodR = run(
      `INSERT INTO exam_periods (session, semester, start_date, end_date, status, created_by) VALUES (?, ?, ?, ?, 'draft', ?)`,
      ["2025/2026", "Harmattan", "2026-08-24", "2026-09-04", dapId]
    );
    const periodId = Number(periodR.lastInsertRowid);

    let start = "2026-08-24"; // Monday
    let dayNumber = 1;
    const examDayIds: number[] = [];
    for (let i = 0; i < 10; i++) {
      const date = addDays(start, i);
      const weekday = WEEKDAYS[new Date(date + "T00:00:00Z").getUTCDay()];
      if (weekday === "Sunday") continue; // no exams on Sunday
      const r = run(`INSERT INTO exam_days (period_id, day_number, exam_date, weekday) VALUES (?, ?, ?, ?)`, [
        periodId,
        dayNumber,
        date,
        weekday,
      ]);
      examDayIds.push(Number(r.lastInsertRowid));
      dayNumber++;
    }

    const slotDefs = [
      { name: "Morning", start: "08:30", end: "11:30", blocked: 0, order: 1 },
      { name: "Afternoon", start: "13:30", end: "15:30", blocked: 1, order: 2 }, // no exams Friday (Jummu'ah)
      { name: "Evening", start: "16:30", end: "18:30", blocked: 0, order: 3 },
    ];
    for (const s of slotDefs) {
      run(
        `INSERT INTO time_slots (period_id, name, start_time, end_time, blocked_on_friday, active, sort_order) VALUES (?, ?, ?, ?, ?, 1, ?)`,
        [periodId, s.name, s.start, s.end, s.blocked, s.order]
      );
    }

    // ---------- Venues ----------
    const venues = [
      { name: "CBT Centre", code: "CBT", building: "ICT Complex", capacity: 300 },
      { name: "New Lecture Room 1", code: "NLR1", building: "NLR Block", capacity: 100 },
      { name: "New Lecture Room 2", code: "NLR2", building: "NLR Block", capacity: 100 },
      { name: "New Lecture Room 3", code: "NLR3", building: "NLR Block", capacity: 100 },
      { name: "New Lecture Room 4", code: "NLR4", building: "NLR Block", capacity: 100 },
      { name: "Main Auditorium", code: "AUD", building: "Convocation Square", capacity: 500 },
      { name: "Engineering Hall", code: "ENGH", building: "Faculty of Engineering", capacity: 200 },
      { name: "Arts Theatre", code: "ARTT", building: "Faculty of Arts", capacity: 250 },
      { name: "Law Auditorium", code: "LAWA", building: "Faculty of Law", capacity: 150 },
      { name: "Sports Complex Hall", code: "SPCH", building: "Sports Complex", capacity: 400 },
    ];
    const venueIds: Record<string, number> = {};
    for (const v of venues) {
      const r = run(`INSERT INTO venues (name, code, building, capacity) VALUES (?, ?, ?, ?)`, [
        v.name,
        v.code,
        v.building,
        v.capacity,
      ]);
      venueIds[v.code] = Number(r.lastInsertRowid);
    }

    // ---------- Venue allocations (DAP -> Sub-Deans, locked) ----------
    const allocations: { venue: string; faculty: string; capacity: number }[] = [
      { venue: "CBT", faculty: "NAS", capacity: 300 },
      { venue: "NLR1", faculty: "MGS", capacity: 100 },
      { venue: "NLR2", faculty: "ART", capacity: 100 },
      { venue: "NLR3", faculty: "SOS", capacity: 100 },
      { venue: "NLR4", faculty: "ENG", capacity: 100 },
      { venue: "AUD", faculty: "ENG", capacity: 500 },
      { venue: "ENGH", faculty: "ENG", capacity: 200 },
      { venue: "ARTT", faculty: "ART", capacity: 250 },
      { venue: "LAWA", faculty: "SOS", capacity: 150 },
      { venue: "SPCH", faculty: "MGS", capacity: 400 },
    ];
    for (const a of allocations) {
      const allocId = run(
        `INSERT INTO venue_allocations (venue_id, faculty_id, period_id, capacity_allocated, allocated_by, locked) VALUES (?, ?, ?, ?, ?, 1)`,
        [venueIds[a.venue], facultyIds[a.faculty], periodId, a.capacity, dapId]
      ).lastInsertRowid;
      const subDeanId = subDeanEmails[a.faculty];
      run(`INSERT INTO notifications (user_id, message, type, link) VALUES (?, ?, 'allocation', '/subdean/venues')`, [
        subDeanId,
        `${venues.find((v) => v.code === a.venue)!.name} (capacity ${a.capacity}) has been allocated and locked to your faculty for the 2025/2026 Harmattan examination period.`,
      ]);
      void allocId;
    }

    // ---------- Invigilators ----------
    for (const f of faculties) {
      for (let i = 1; i <= 3; i++) {
        run(`INSERT INTO invigilators (name, email, phone, faculty_id) VALUES (?, ?, ?, ?)`, [
          `${f.code} Invigilator ${i}`,
          `invigilator${i}.${f.code.toLowerCase()}@university.edu.ng`,
          `080000000${i}`,
          facultyIds[f.code],
        ]);
      }
    }

    console.log(
      `Seeded ${faculties.length} faculties, ${Object.keys(departmentIds).length} departments, ${courseCount} courses, ` +
        `${studentCount} students, ${registrationCount} course registrations, ${venues.length} venues, ${examDayIds.length} exam days.`
    );
  });

  const userCount = get<{ c: number }>("SELECT COUNT(*) as c FROM users");
  console.log(`Users created: ${userCount?.c}. Default password for every seeded account: ${PASSWORD}`);
  console.log("Login as DAP with dap@university.edu.ng to onboard real staff and set real passwords.");
  const all_ = all;
  void all_;

  // node:sqlite may not flush pages to disk until the connection closes —
  // close explicitly so a short-lived script like this one persists its writes.
  db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
