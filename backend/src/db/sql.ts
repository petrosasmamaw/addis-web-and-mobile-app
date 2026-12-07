/**
 * Builds "col = $n" pairs for a partial UPDATE. Column names come only from the
 * `columns` whitelist written in code, never from the request; values are parameters.
 * Keys whose value is `undefined` are skipped (not sent = leave unchanged).
 */
export function setClause(
  patch: Record<string, unknown>,
  columns: Record<string, string>,
  firstParam = 1,
): { sql: string; values: unknown[] } {
  const parts: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (patch[key] === undefined) continue;
    values.push(patch[key]);
    parts.push(`${column} = $${firstParam + values.length - 1}`);
  }
  return { sql: parts.join(', '), values };
}

/** Collects WHERE conditions with numbered parameters. */
export class Where {
  readonly conditions: string[] = [];
  readonly values: unknown[] = [];

  /** `sql` uses `?` for the single parameter, e.g. where.add('s.status = ?', status). */
  add(sql: string, value: unknown): this {
    this.values.push(value);
    this.conditions.push(sql.replaceAll('?', `$${this.values.length}`));
    return this;
  }

  raw(sql: string): this {
    this.conditions.push(sql);
    return this;
  }

  get sql(): string {
    return this.conditions.length ? `WHERE ${this.conditions.join(' AND ')}` : '';
  }

  /** Placeholder for the next value pushed after the conditions (LIMIT, OFFSET). */
  next(value: unknown): string {
    this.values.push(value);
    return `$${this.values.length}`;
  }
}

/** "%term%" for ILIKE with the user's %, _ and \ escaped, so they match literally. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, '\\$&')}%`;
}

/**
 * Search text -> a prefix tsquery ("copp cab" -> "copp:* & cab:*") so results appear while typing.
 * Only letters and digits survive, so the result is always valid tsquery syntax. null when nothing is left.
 */
export function prefixTsQuery(q: string): string | null {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8);
  return words?.length ? words.map((w) => `${w}:*`).join(' & ') : null;
}
