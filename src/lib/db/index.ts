import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

// Single source of truth: one SQLite file backs every dashboard, timetable,
// and report. node:sqlite is Node's built-in driver (Node >= 22.5), so the
// app needs no native module compilation and no external binary downloads.

// DATA_DIR can be overridden (e.g. to a mounted volume path on a host like
// Railway) so the SQLite file survives container restarts/redeploys.
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "exam.db");

declare global {
  // eslint-disable-next-line no-var
  var __examDb: DatabaseSync | undefined;
}

function init(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA foreign_keys = ON;");
  const schema = fs.readFileSync(path.join(process.cwd(), "src/lib/db/schema.sql"), "utf-8");
  db.exec(schema);
  return db;
}

// Reuse a single connection across hot reloads / route handler invocations.
export const db: DatabaseSync = global.__examDb ?? init();
if (process.env.NODE_ENV !== "production") global.__examDb = db;

// node:sqlite does not always flush pages to disk until the connection is
// closed, so make sure short-lived processes (scripts, `next build`) and
// abrupt server shutdowns still persist committed data.
let closed = false;
function closeOnExit() {
  if (closed) return;
  closed = true;
  try {
    db.close();
  } catch {
    // already closed
  }
}
process.once("exit", closeOnExit);
process.once("SIGINT", () => { closeOnExit(); process.exit(0); });
process.once("SIGTERM", () => { closeOnExit(); process.exit(0); });

export type Row = Record<string, unknown>;

// node:sqlite returns rows as null-prototype objects, which React refuses to
// serialize from a Server Component to a Client Component ("Only plain
// objects... can be passed"). Spread each row into a normal object literal.
function toPlain<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

export function all<T = Row>(sql: string, params: unknown[] = []): T[] {
  const stmt = db.prepare(sql);
  return (stmt.all(...(params as never[])) as unknown[]).map((r) => toPlain<T>(r));
}

export function get<T = Row>(sql: string, params: unknown[] = []): T | undefined {
  const stmt = db.prepare(sql);
  const row = stmt.get(...(params as never[]));
  return row === undefined ? undefined : toPlain<T>(row);
}

export function run(sql: string, params: unknown[] = []) {
  const stmt = db.prepare(sql);
  return stmt.run(...(params as never[]));
}

export function tx<T>(fn: () => T): T {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
