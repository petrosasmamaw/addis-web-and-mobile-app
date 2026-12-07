import { pool, type Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { pageMeta } from '../../utils/response.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import type { PaymentListQuery, SettingsInput, SubmitInput } from './schema.js';

export type BillingKind = 'shop' | 'electrician';
/** off: billing disabled. active: paid. due_soon: paid, few days left. expired / unpaid: locked. */
export type BillingStatus = 'off' | 'active' | 'due_soon' | 'expired' | 'unpaid';

const DAY = 86_400_000;

interface SettingsRow {
  enabled: boolean;
  cbe_account_name: string | null;
  cbe_account_number: string | null;
  telebirr_name: string | null;
  telebirr_number: string | null;
  shop_fee: number;
  electrician_fee: number;
  period_days: number;
  reminder_days: number;
  updated_at: Date;
}

/** Where each kind keeps its paid_until, and which column points at the user. */
const TARGET = {
  shop: { table: 'shops', userCol: 'owner_id' },
  electrician: { table: 'electrician_profiles', userCol: 'user_id' },
} as const;

async function settingsRow(db: Queryable = pool): Promise<SettingsRow> {
  const { rows } = await db.query<SettingsRow>('SELECT * FROM payment_settings WHERE id = 1');
  if (!rows[0]) throw new AppError('INTERNAL', 'Payment settings are missing; run migrations');
  return rows[0];
}

function toSettings(r: SettingsRow) {
  return {
    enabled: r.enabled,
    cbeAccountName: r.cbe_account_name,
    cbeAccountNumber: r.cbe_account_number,
    telebirrName: r.telebirr_name,
    telebirrNumber: r.telebirr_number,
    shopFee: r.shop_fee,
    electricianFee: r.electrician_fee,
    periodDays: r.period_days,
    reminderDays: r.reminder_days,
    updatedAt: r.updated_at,
  };
}

/** The payment methods an owner can pick: only those the admin filled in. */
function accountsOf(r: SettingsRow) {
  return {
    cbe:
      r.cbe_account_number ? { name: r.cbe_account_name ?? '', number: r.cbe_account_number } : null,
    telebirr:
      r.telebirr_number ? { name: r.telebirr_name ?? '', number: r.telebirr_number } : null,
  };
}

export function computeStatus(
  enabled: boolean,
  paidUntil: Date | null,
  reminderDays: number,
  now = Date.now(),
): { status: BillingStatus; daysLeft: number | null } {
  const daysLeft = paidUntil ? Math.max(0, Math.ceil((paidUntil.getTime() - now) / DAY)) : null;
  if (!enabled) return { status: 'off', daysLeft };
  if (!paidUntil) return { status: 'unpaid', daysLeft };
  if (paidUntil.getTime() <= now) return { status: 'expired', daysLeft: 0 };
  return { status: daysLeft! <= reminderDays ? 'due_soon' : 'active', daysLeft };
}

interface PaymentRow {
  id: string;
  user_id: string;
  kind: BillingKind;
  method: 'cbe' | 'telebirr';
  amount: number;
  reference: string | null;
  screenshot_url: string;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  period_start: Date | null;
  period_end: Date | null;
  reviewed_at: Date | null;
  created_at: Date;
}

function toPayment(r: PaymentRow) {
  return {
    id: r.id,
    kind: r.kind,
    method: r.method,
    amount: r.amount,
    reference: r.reference,
    screenshotUrl: r.screenshot_url,
    status: r.status,
    rejectionReason: r.rejection_reason,
    periodStart: r.period_start,
    periodEnd: r.period_end,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
  };
}

async function account(db: Queryable, userId: string, kind: BillingKind) {
  const t = TARGET[kind];
  const { rows } = await db.query<{ id: string; status: string; paid_until: Date | null }>(
    `SELECT id, status, paid_until FROM ${t.table} WHERE ${t.userCol} = $1`,
    [userId],
  );
  if (!rows[0]) throw AppError.forbidden();
  return rows[0];
}

/** Only approved accounts are locked: pending ones are already limited by the approval flow. */
export async function isLocked(userId: string, kind: BillingKind): Promise<boolean> {
  const s = await settingsRow();
  if (!s.enabled) return false;
  const a = await account(pool, userId, kind);
  if (a.status !== 'approved') return false;
  const { status } = computeStatus(true, a.paid_until, s.reminder_days);
  return status === 'expired' || status === 'unpaid';
}

/**
 * Use after requireAuth + requireRole. While the bill is unpaid every change is blocked
 * (reads stay open, so the dashboard still shows everything, just greyed out).
 */
export function requirePaid(kind: BillingKind) {
  return async (req: { method: string; user?: { id: string } }, _res: unknown, next: () => void) => {
    if (req.method === 'GET' || req.method === 'HEAD' || !req.user) return next();
    if (await isLocked(req.user.id, kind)) {
      throw new AppError('PAYMENT_REQUIRED', 'Please pay your bill to use your dashboard');
    }
    next();
  };
}

/** Everything the owner's dashboard and payment page need, in one call. */
export async function myBilling(userId: string, kind: BillingKind) {
  const s = await settingsRow();
  const a = await account(pool, userId, kind);
  const { status, daysLeft } = computeStatus(s.enabled, a.paid_until, s.reminder_days);
  const { rows } = await pool.query<PaymentRow>(
    'SELECT * FROM subscription_payments WHERE user_id = $1 ORDER BY created_at DESC LIMIT 12',
    [userId],
  );
  const history = rows.map(toPayment);
  const pending = history.find((p) => p.status === 'pending') ?? null;
  const latest = history[0];
  return {
    enabled: s.enabled,
    status,
    locked: s.enabled && a.status === 'approved' && (status === 'expired' || status === 'unpaid'),
    paidUntil: a.paid_until,
    daysLeft,
    fee: kind === 'shop' ? s.shop_fee : s.electrician_fee,
    periodDays: s.period_days,
    reminderDays: s.reminder_days,
    accounts: accountsOf(s),
    pending,
    lastRejected: latest?.status === 'rejected' ? latest : null,
    history,
  };
}

export async function submitPayment(
  userId: string,
  kind: BillingKind,
  input: SubmitInput,
  files: { buffer: Buffer }[],
) {
  const s = await settingsRow();
  if (!s.enabled) throw AppError.conflict('Payments are not turned on');
  if (!accountsOf(s)[input.method]) throw AppError.validation('This payment method is not available', [
    { field: 'method', message: 'Pick another method' },
  ]);
  await account(pool, userId, kind);
  const waiting = await pool.query('SELECT 1 FROM subscription_payments WHERE user_id = $1 AND status = $2', [
    userId,
    'pending',
  ]);
  if (waiting.rowCount) throw AppError.conflict('Your last payment is still being checked');
  await assertImages(files, 'image');
  const [img] = await uploadImages([files[0]!.buffer], 'payments');
  try {
    await tx(async (db) => {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO subscription_payments (user_id, kind, method, amount, reference, screenshot_url, screenshot_public_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
        [userId, kind, input.method, kind === 'shop' ? s.shop_fee : s.electrician_fee, input.reference ?? null, img!.url, img!.publicId],
      );
      await audit(db, { actorId: userId, action: 'payment.submit', entity: 'payment', entityId: rows[0]!.id });
    });
  } catch (err) {
    await destroyQuietly([img!.publicId]);
    if ((err as { code?: string }).code === '23505') throw AppError.conflict('Your last payment is still being checked');
    throw err;
  }
  return myBilling(userId, kind);
}

// ---------- admin ----------

export async function getSettings() {
  return toSettings(await settingsRow());
}

export async function updateSettings(actorId: string, input: SettingsInput) {
  if (input.enabled && !input.cbeAccountNumber && !input.telebirrNumber) {
    throw AppError.validation('Add a CBE account or a Telebirr number before turning payments on', [
      { field: 'cbeAccountNumber', message: 'Add at least one payment account' },
    ]);
  }
  await tx(async (db) => {
    await db.query(
      `UPDATE payment_settings SET enabled = $1, cbe_account_name = $2, cbe_account_number = $3,
         telebirr_name = $4, telebirr_number = $5, shop_fee = $6, electrician_fee = $7,
         period_days = $8, reminder_days = $9, updated_at = now(), updated_by = $10
       WHERE id = 1`,
      [
        input.enabled,
        input.cbeAccountName ?? null,
        input.cbeAccountNumber ?? null,
        input.telebirrName ?? null,
        input.telebirrNumber ?? null,
        input.shopFee,
        input.electricianFee,
        input.periodDays,
        input.reminderDays,
        actorId,
      ],
    );
    await audit(db, { actorId, action: 'billing.settings', entity: 'payment_settings', meta: { enabled: input.enabled } });
  });
  return getSettings();
}

export async function listPayments(q: PaymentListQuery) {
  const where = q.status ? 'WHERE sp.status = $1' : '';
  const params: unknown[] = q.status ? [q.status] : [];
  const base = `FROM subscription_payments sp
    JOIN users u ON u.id = sp.user_id
    LEFT JOIN shops sh ON sp.kind = 'shop' AND sh.owner_id = sp.user_id
    LEFT JOIN electrician_profiles ep ON sp.kind = 'electrician' AND ep.user_id = sp.user_id
    ${where}`;
  const total = Number((await pool.query<{ n: string }>(`SELECT count(*) AS n ${base}`, params)).rows[0]!.n);
  const { rows } = await pool.query<PaymentRow & { full_name: string; phone: string; shop_name: string | null; paid_until: Date | null }>(
    `SELECT sp.*, u.full_name, u.phone, sh.name AS shop_name, COALESCE(sh.paid_until, ep.paid_until) AS paid_until
     ${base}
     ORDER BY (sp.status = 'pending') DESC, sp.created_at DESC
     LIMIT ${q.limit} OFFSET ${(q.page - 1) * q.limit}`,
    params,
  );
  return {
    items: rows.map((r) => ({
      ...toPayment(r),
      user: { id: r.user_id, fullName: r.full_name, phone: r.phone },
      name: r.shop_name ?? r.full_name,
      paidUntil: r.paid_until,
    })),
    meta: pageMeta(q.page, q.limit, total),
  };
}

async function lockPending(db: Queryable, id: string) {
  const { rows } = await db.query<PaymentRow>('SELECT * FROM subscription_payments WHERE id = $1 FOR UPDATE', [id]);
  const p = rows[0];
  if (!p) throw AppError.notFound('Payment');
  if (p.status !== 'pending') throw AppError.conflict('This payment was already reviewed');
  return p;
}

/** Approve: the paid period starts now, or at the end of the current one if it is still running. */
export async function approvePayment(actorId: string, id: string) {
  await tx(async (db) => {
    const p = await lockPending(db, id);
    const s = await settingsRow(db);
    const t = TARGET[p.kind];
    const { rows } = await db.query<{ start: Date; end: Date }>(
      `UPDATE ${t.table} SET paid_until = GREATEST(now(), COALESCE(paid_until, now())) + make_interval(days => $2)
       WHERE ${t.userCol} = $1
       RETURNING paid_until - make_interval(days => $2) AS start, paid_until AS end`,
      [p.user_id, s.period_days],
    );
    if (!rows[0]) throw AppError.conflict('This account no longer exists');
    await db.query(
      `UPDATE subscription_payments SET status = 'approved', period_start = $2, period_end = $3,
         reviewed_by = $4, reviewed_at = now() WHERE id = $1`,
      [id, rows[0].start, rows[0].end, actorId],
    );
    await audit(db, { actorId, action: 'payment.approve', entity: 'payment', entityId: id, meta: { until: rows[0].end } });
  });
}

export async function rejectPayment(actorId: string, id: string, reason: string) {
  await tx(async (db) => {
    await lockPending(db, id);
    await db.query(
      `UPDATE subscription_payments SET status = 'rejected', rejection_reason = $2,
         reviewed_by = $3, reviewed_at = now() WHERE id = $1`,
      [id, reason, actorId],
    );
    await audit(db, { actorId, action: 'payment.reject', entity: 'payment', entityId: id, meta: { reason } });
  });
}
