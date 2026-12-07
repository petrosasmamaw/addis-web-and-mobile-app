import type { Queryable } from '../db/pool.js';

export interface AuditEntry {
  actorId: string | null;
  /** e.g. shop.approve, user.deactivate, category.create */
  action: string;
  entity: string;
  /** UUID entities only. Integer ids (categories, skills) go in meta.id. */
  entityId?: string | null;
  meta?: Record<string, unknown>;
}

/** Pass the same transaction client as the action, so the log and the change commit together. */
export async function audit(db: Queryable, entry: AuditEntry): Promise<void> {
  await db.query(
    'INSERT INTO audit_logs (actor_id, action, entity, entity_id, meta) VALUES ($1, $2, $3, $4, $5)',
    [entry.actorId, entry.action, entry.entity, entry.entityId ?? null, JSON.stringify(entry.meta ?? {})],
  );
}
