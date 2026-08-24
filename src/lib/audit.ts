import { run } from "./db";

export function logAudit(
  userId: number | null,
  action: string,
  entity: string,
  entityId: string | number | bigint | null,
  before: unknown = null,
  after: unknown = null
) {
  run(
    `INSERT INTO audit_logs (user_id, action, entity, entity_id, before_json, after_json) VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      action,
      entity,
      entityId === null ? null : String(entityId),
      before === null ? null : JSON.stringify(before),
      after === null ? null : JSON.stringify(after),
    ]
  );
}

export function notify(userId: number, message: string, type: string = "info", link: string | null = null) {
  run(`INSERT INTO notifications (user_id, message, type, link) VALUES (?, ?, ?, ?)`, [
    userId,
    message,
    type,
    link,
  ]);
}
