-- Smart University Examination Timetable & Monitoring System
-- SQLite schema (single source of truth)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('DAP','SUB_DEAN','MONITORING','ACADEMIC_PLANNING','REGISTRAR','VC','DVC')),
  faculty_id INTEGER REFERENCES faculties(id),
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS faculties (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS departments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  UNIQUE(faculty_id, code)
);

CREATE TABLE IF NOT EXISTS programmes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  UNIQUE(department_id, code)
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  department_id INTEGER REFERENCES departments(id),
  programme_id INTEGER REFERENCES programmes(id),
  course_code TEXT NOT NULL,
  course_title TEXT NOT NULL,
  course_credit REAL,
  course_unit REAL,
  course_status TEXT CHECK (course_status IN ('Core','Elective')),
  semester TEXT NOT NULL CHECK (semester IN ('Harmattan','Rain')),
  population INTEGER NOT NULL DEFAULT 0,
  session TEXT NOT NULL DEFAULT '2025/2026',
  source TEXT NOT NULL DEFAULT 'import' CHECK (source IN ('import','manual','approved_request')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(course_code, session, semester)
);

CREATE TABLE IF NOT EXISTS course_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requested_by INTEGER NOT NULL REFERENCES users(id),
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  course_code TEXT NOT NULL,
  course_title TEXT NOT NULL,
  course_credit REAL,
  course_unit REAL,
  semester TEXT NOT NULL CHECK (semester IN ('Harmattan','Rain')),
  population INTEGER NOT NULL DEFAULT 0,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS exam_periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session TEXT NOT NULL,
  semester TEXT NOT NULL CHECK (semester IN ('Harmattan','Rain')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','closed')),
  created_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS exam_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_id INTEGER NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  exam_date TEXT NOT NULL,
  weekday TEXT NOT NULL,
  UNIQUE(period_id, exam_date)
);

CREATE TABLE IF NOT EXISTS time_slots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_id INTEGER NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  blocked_on_friday INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  building TEXT,
  capacity INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS venue_allocations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  period_id INTEGER NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
  capacity_allocated INTEGER NOT NULL,
  allocated_by INTEGER REFERENCES users(id),
  locked INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(venue_id, faculty_id, period_id)
);

-- A sub-dean can release their locked venue for a specific day+slot when no exam is scheduled,
-- making that capacity available to other faculties sharing the same venue for that slot.
CREATE TABLE IF NOT EXISTS venue_releases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_allocation_id INTEGER NOT NULL REFERENCES venue_allocations(id) ON DELETE CASCADE,
  exam_day_id INTEGER NOT NULL REFERENCES exam_days(id),
  time_slot_id INTEGER NOT NULL REFERENCES time_slots(id),
  released_by INTEGER REFERENCES users(id),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(venue_allocation_id, exam_day_id, time_slot_id)
);

CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id),
  period_id INTEGER NOT NULL REFERENCES exam_periods(id) ON DELETE CASCADE,
  exam_day_id INTEGER NOT NULL REFERENCES exam_days(id),
  time_slot_id INTEGER NOT NULL REFERENCES time_slots(id),
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  expected_population INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','ongoing','completed','delayed','incident','cancelled')),
  question_paper_status TEXT NOT NULL DEFAULT 'pending' CHECK (question_paper_status IN ('pending','submitted','verified','printed','delivered','received')),
  remarks TEXT,
  scheduled_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One exam may span multiple venues if population exceeds a single venue's capacity
CREATE TABLE IF NOT EXISTS exam_venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  venue_allocation_id INTEGER REFERENCES venue_allocations(id),
  capacity_allocated INTEGER NOT NULL,
  UNIQUE(exam_id, venue_id)
);

CREATE TABLE IF NOT EXISTS invigilators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS exam_invigilators (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  invigilator_id INTEGER NOT NULL REFERENCES invigilators(id),
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','confirmed','present','absent')),
  marked_by INTEGER REFERENCES users(id),
  marked_at TEXT,
  UNIQUE(exam_id, invigilator_id)
);

CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  matric_no TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  faculty_id INTEGER NOT NULL REFERENCES faculties(id),
  department_id INTEGER REFERENCES departments(id),
  programme_id INTEGER REFERENCES programmes(id),
  level INTEGER NOT NULL,
  session TEXT NOT NULL DEFAULT '2025/2026',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- The ground truth for student-level conflict detection: a student cannot sit
-- two examinations scheduled at the same day + time slot.
CREATE TABLE IF NOT EXISTS course_registrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  session TEXT NOT NULL,
  semester TEXT NOT NULL CHECK (semester IN ('Harmattan','Rain')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, course_id)
);

CREATE TABLE IF NOT EXISTS exam_incidents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  reported_by INTEGER REFERENCES users(id),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution_note TEXT,
  resolved_by INTEGER REFERENCES users(id),
  resolved_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS monitoring_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL REFERENCES exams(id) ON DELETE CASCADE,
  item TEXT NOT NULL CHECK (item IN ('question_paper_arrival','invigilator_attendance','question_paper_quality','general')),
  status TEXT NOT NULL,
  note TEXT,
  recorded_by INTEGER REFERENCES users(id),
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  link TEXT,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  before_json TEXT,
  after_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_courses_code ON courses(course_code);
CREATE INDEX IF NOT EXISTS idx_exams_day_slot ON exams(exam_day_id, time_slot_id);
CREATE INDEX IF NOT EXISTS idx_exam_venues_venue ON exam_venues(venue_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_students_matric ON students(matric_no);
CREATE INDEX IF NOT EXISTS idx_registrations_student ON course_registrations(student_id);
CREATE INDEX IF NOT EXISTS idx_registrations_course ON course_registrations(course_id);
CREATE INDEX IF NOT EXISTS idx_incidents_exam ON exam_incidents(exam_id);
