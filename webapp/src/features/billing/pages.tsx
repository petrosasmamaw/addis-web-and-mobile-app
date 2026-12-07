import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  Check,
  Clock,
  Copy,
  ImagePlus,
  Landmark,
  Lock,
  Smartphone,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode, type SyntheticEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { useToast } from '@/app/toast';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Pagination,
  Skeleton,
  StatusBadge,
  Switch,
  Tabs,
  cn,
} from '@/components/ui';
import { useAuth } from '@/features/auth/hooks';
import { PageHeader, ReasonModal, fmtDate, useReviewStatus } from '@/features/dashboard/common';
import { errorMessage } from '@/lib/errors';
import {
  birr,
  sendPayment,
  useAdminPaymentsQuery,
  useApprovePaymentMutation,
  useMyBillingQuery,
  usePaymentSettingsQuery,
  useRejectPaymentMutation,
  useSavePaymentSettingsMutation,
  type MyBilling,
  type PayMethod,
  type PaymentSettings,
  type PaymentStatus,
} from './api';

export const PAY_PATH = '/dashboard/payment';

/** The owner's bill. Skipped for admins/customers; refreshed when the tab gets focus. */
export function useBilling() {
  const { user } = useAuth();
  const owner = user?.role === 'shop' || user?.role === 'electrician';
  const { data } = useMyBillingQuery(undefined, {
    skip: !owner,
    refetchOnFocus: true,
    refetchOnMountOrArgChange: 60,
  });
  const { status: review } = useReviewStatus();
  const on = !!data?.enabled && review === 'approved';
  return { bill: on ? data : undefined, locked: on && !!data?.locked };
}

const METHOD: Record<PayMethod, { label: string; icon: LucideIcon }> = {
  cbe: { label: 'CBE (bank)', icon: Landmark },
  telebirr: { label: 'Telebirr', icon: Smartphone },
};

/* ------------------------------------------------------------------ */
/* Dashboard banner                                                    */
/* ------------------------------------------------------------------ */

/** Reminder (last days) or "please pay" bar at the top of every dashboard page. */
export function BillingBanner() {
  const { t } = useTranslation();
  const { bill, locked } = useBilling();
  const onPayPage = useLocation().pathname === PAY_PATH;
  if (!bill) return null;

  let tone: string;
  let Icon: LucideIcon = Clock;
  let title: string;
  let body: string;
  if (bill.pending) {
    tone = 'border-volt/40 bg-volt-tint';
    title = t('bill.pendingTitle', 'Payment sent. We are checking it.');
    body = locked
      ? t('bill.pendingLocked', 'Your dashboard opens as soon as the payment is approved.')
      : t('bill.pendingBody', 'You will get {{n}} more days when it is approved.', {
          n: bill.periodDays,
        });
  } else if (locked) {
    tone = 'border-danger/30 bg-danger-tint';
    Icon = Lock;
    title = t('bill.lockedTitle', 'Please pay your bill');
    body = bill.lastRejected?.rejectionReason
      ? t('bill.rejectedBody', 'Your last payment was not accepted: {{r}}. Please send it again.', {
          r: bill.lastRejected.rejectionReason,
        })
      : t(
          'bill.lockedBody',
          'Customers cannot see you and you cannot make changes until you pay {{fee}}.',
          { fee: birr(bill.fee) },
        );
  } else if (bill.status === 'due_soon') {
    tone = 'border-warning/30 bg-warning-tint';
    Icon = CalendarClock;
    title =
      bill.daysLeft === 1
        ? t('bill.dueTomorrow', 'Your plan ends tomorrow')
        : t('bill.dueTitle', 'Your plan ends in {{n}} days', { n: bill.daysLeft });
    body = t('bill.dueBody', 'Pay {{fee}} before {{date}} so customers can still find you.', {
      fee: birr(bill.fee),
      date: fmtDate(bill.paidUntil),
    });
  } else return null;

  return (
    <div
      role="status"
      className={cn('flex flex-wrap items-center gap-3 border-b px-4 py-3 md:px-8', tone)}
    >
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full',
          locked && !bill.pending ? 'bg-danger text-white' : 'bg-ink text-accent',
        )}
      >
        <Icon size={18} aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{title}</p>
        <p className="text-small text-ink-soft">{body}</p>
      </div>
      {!bill.pending && !onPayPage && (
        <Link
          to={PAY_PATH}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-5 text-small font-extrabold text-white hover:bg-volt-ink"
        >
          <Wallet size={16} className="text-accent" aria-hidden />
          {locked ? t('bill.payBill', 'Pay bill') : t('bill.payNow', 'Pay now')}
        </Link>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Lock: pages stay visible, every control says "please pay"           */
/* ------------------------------------------------------------------ */

const CONTROL =
  'button, a, input, select, textarea, label, summary, [role="button"], [role="switch"], [role="tab"], [contenteditable="true"]';

/**
 * Wraps dashboard content. While the bill is unpaid, pages still show but nothing can be
 * clicked or typed in: any try shows "Please pay your bill". The payment and account pages
 * stay open.
 */
export function BillingLock({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { locked } = useBilling();
  const active = locked && pathname !== PAY_PATH && pathname !== '/dashboard/account';

  if (!active) return <>{children}</>;

  const stop = (e: SyntheticEvent) => {
    const el = (e.target as HTMLElement).closest(CONTROL);
    if (!el || (el as HTMLElement).dataset.payLink !== undefined) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'focus') (el as HTMLElement).blur();
    toast(t('bill.lockedToast', 'Please pay your bill to use your dashboard.'), 'danger');
  };

  return (
    <div className="relative">
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[20px] border border-danger/25 bg-surface p-4 shadow-[0_6px_14px_rgb(16_29_73/0.06)]">
        <span className="grid size-11 place-items-center rounded-full bg-danger-tint text-danger">
          <Lock size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-ink">{t('bill.lockedTitle', 'Please pay your bill')}</p>
          <p className="text-small text-ink-soft">
            {t('bill.lockedView', 'You can look, but changes are turned off until you pay.')}
          </p>
        </div>
        <Button variant="accent" onClick={() => navigate(PAY_PATH)}>
          <Wallet size={16} aria-hidden />
          {t('bill.payBill', 'Pay bill')}
        </Button>
      </div>
      <div
        aria-disabled
        onClickCapture={stop}
        onFocusCapture={stop}
        onSubmitCapture={stop}
        onKeyDownCapture={(e) => (e.key === 'Enter' || e.key === ' ') && stop(e)}
        className="opacity-60 grayscale-[0.4] select-none"
      >
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Payment page (owner)                                               */
/* ------------------------------------------------------------------ */

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <div className="flex items-center gap-3 rounded-[14px] bg-surface px-4 py-3 ring-1 ring-line">
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-bold tracking-wide text-muted uppercase">{label}</p>
        <p className="truncate text-[1.15rem] font-extrabold text-ink tabular">{value}</p>
      </div>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(value);
          toast(t('bill.copied', 'Copied'), 'success');
        }}
        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-volt-tint px-4 text-small font-extrabold text-volt-ink hover:bg-volt/30"
      >
        <Copy size={15} aria-hidden />
        {t('bill.copy', 'Copy')}
      </button>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="rounded-[22px] border border-line bg-surface p-4 shadow-[0_6px_14px_rgb(16_29_73/0.05)] md:p-5">
      <h2 className="mb-3 flex items-center gap-2.5 text-[1.05rem] font-extrabold text-ink">
        <span className="grid size-8 place-items-center rounded-full bg-ink text-small text-accent">
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function statusText(t: TFunction, bill: MyBilling) {
  if (bill.pending) return t('bill.sWaiting', 'Waiting for approval');
  switch (bill.status) {
    case 'active':
      return t('bill.sActive', 'Paid');
    case 'due_soon':
      return t('bill.sDue', 'Ends soon');
    case 'expired':
      return t('bill.sExpired', 'Not paid');
    default:
      return t('bill.sUnpaid', 'Not paid yet');
  }
}

export function PaymentPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const {
    data: bill,
    isLoading,
    isError,
    refetch,
  } = useMyBillingQuery(undefined, {
    refetchOnFocus: true,
  });
  const methods = useMemo(
    () =>
      bill ? (['cbe', 'telebirr'] as PayMethod[]).filter((m) => bill.accounts[m] != null) : [],
    [bill],
  );
  const [picked, setMethod] = useState<PayMethod | null>(null);
  // With only one way to pay, it is chosen already.
  const method = picked ?? (methods.length === 1 ? methods[0]! : null);
  const [file, setFile] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [sending, setSending] = useState(false);
  const [pct, setPct] = useState(0);
  const [showErr, setShowErr] = useState(false);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  if (isLoading) return <Skeleton className="h-[480px] w-full rounded-[28px]" />;
  if (isError || !bill)
    return (
      <ErrorState
        message={t('common.loadError', 'Could not load. Please try again.')}
        onRetry={refetch}
      />
    );

  const header = (
    <PageHeader
      eyebrow={t('bill.eyebrow', 'Monthly bill')}
      title={t('bill.title', 'Pay your bill')}
      sub={t('bill.sub', 'One payment keeps you open for {{n}} days.', { n: bill.periodDays })}
    >
      <div className="grid grid-cols-3 gap-2 md:max-w-xl">
        {[
          { icon: Wallet, label: t('bill.amount', 'Amount'), value: birr(bill.fee) },
          { icon: BadgeCheck, label: t('bill.status', 'Status'), value: statusText(t, bill) },
          {
            icon: CalendarClock,
            label: t('bill.paidUntil', 'Open until'),
            value: bill.paidUntil ? fmtDate(bill.paidUntil) : '—',
          },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-[16px] bg-white/10 px-3 py-2.5 ring-1 ring-white/10">
            <Icon size={16} className="text-accent" aria-hidden />
            <p className="mt-1 truncate text-[1rem] leading-tight font-extrabold text-white">
              {value}
            </p>
            <p className="text-[11.5px] text-white/65">{label}</p>
          </div>
        ))}
      </div>
    </PageHeader>
  );

  if (!bill.enabled) {
    return (
      <div className="mx-auto max-w-2xl">
        {header}
        <EmptyState
          title={t('bill.offTitle', 'Nothing to pay')}
          body={t('bill.offBody', 'There is no monthly bill right now.')}
        />
      </div>
    );
  }

  const submit = async () => {
    setShowErr(true);
    if (!method || !file) return;
    setSending(true);
    try {
      await sendPayment(method, reference, file, setPct);
      toast(t('bill.sent', 'Payment sent. We will check it soon.'), 'success');
      setFile(null);
      setReference('');
      setShowErr(false);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setSending(false);
      setPct(0);
    }
  };

  const account = method ? bill.accounts[method] : null;

  return (
    <div className="mx-auto max-w-2xl">
      {header}

      {bill.pending ? (
        <section className="flex flex-col items-center rounded-[24px] border border-volt/40 bg-volt-tint p-6 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-ink text-accent">
            <Clock size={30} aria-hidden />
          </span>
          <h2 className="mt-3 text-h3 font-extrabold text-ink">
            {t('bill.pendingTitle', 'Payment sent. We are checking it.')}
          </h2>
          <p className="mt-1 max-w-md text-ink-soft">
            {t(
              'bill.pendingLong',
              'You sent {{fee}} by {{m}} on {{d}}. You will be able to use everything as soon as it is approved.',
              {
                fee: birr(bill.pending.amount),
                m: METHOD[bill.pending.method].label,
                d: fmtDate(bill.pending.createdAt),
              },
            )}
          </p>
          <img
            src={bill.pending.screenshotUrl}
            alt={t('bill.screenshot', 'Payment screenshot')}
            className="mt-4 max-h-64 rounded-[14px] object-contain ring-1 ring-line"
          />
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          {bill.lastRejected && (
            <div className="flex items-start gap-3 rounded-[18px] border border-danger/25 bg-danger-tint p-4">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />
              <p className="text-ink">
                <span className="font-bold">
                  {t('bill.rejectedTitle', 'Your last payment was not accepted.')}
                </span>{' '}
                {bill.lastRejected.rejectionReason}
              </p>
            </div>
          )}

          <Step n={1} title={t('bill.step1', 'Choose how you pay')}>
            {methods.length === 0 ? (
              <p className="text-ink-soft">
                {t('bill.noMethods', 'Payment accounts are not ready yet. Please try again later.')}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3" role="radiogroup">
                {methods.map((m) => {
                  const { label, icon: Icon } = METHOD[m];
                  const on = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setMethod(m)}
                      className={cn(
                        'relative flex flex-col items-center gap-2 rounded-[18px] border-2 px-3 py-5 transition-colors',
                        on
                          ? 'border-ink bg-ink text-white'
                          : 'border-line bg-canvas text-ink hover:border-volt',
                      )}
                    >
                      {on && (
                        <Check
                          size={18}
                          className="absolute top-2.5 right-2.5 text-accent"
                          aria-hidden
                        />
                      )}
                      <span
                        className={cn(
                          'grid size-12 place-items-center rounded-full',
                          on ? 'bg-accent text-ink' : 'bg-volt-tint text-volt-ink',
                        )}
                      >
                        <Icon size={24} aria-hidden />
                      </span>
                      <span className="text-[1.05rem] font-extrabold">{label}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {showErr && !method && methods.length > 0 && (
              <p role="alert" className="mt-2 text-small text-danger">
                {t('bill.pickMethod', 'Choose CBE or Telebirr')}
              </p>
            )}
          </Step>

          {account && method && (
            <Step
              n={2}
              title={t('bill.step2', 'Send {{fee}} to this account', { fee: birr(bill.fee) })}
            >
              <div className="flex flex-col gap-2 rounded-[16px] bg-canvas p-3">
                <CopyRow
                  label={
                    method === 'cbe'
                      ? t('bill.accNumber', 'Account number')
                      : t('bill.phoneNumber', 'Telebirr number')
                  }
                  value={account.number}
                />
                {account.name && <CopyRow label={t('bill.accName', 'Name')} value={account.name} />}
                <CopyRow label={t('bill.amount', 'Amount')} value={birr(bill.fee)} />
              </div>
            </Step>
          )}

          <Step n={method ? 3 : 2} title={t('bill.step3', 'Add the screenshot of your payment')}>
            <label
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[18px] border-2 border-dashed p-5 text-center transition-colors',
                preview ? 'border-volt bg-volt-tint/40' : 'border-line bg-canvas hover:border-volt',
              )}
            >
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {preview ? (
                <>
                  <img src={preview} alt="" className="max-h-60 rounded-[12px] object-contain" />
                  <span className="text-small font-bold text-volt-ink">
                    {t('bill.changePhoto', 'Tap to change photo')}
                  </span>
                </>
              ) : (
                <>
                  <span className="grid size-14 place-items-center rounded-full bg-volt-tint text-volt-ink">
                    <ImagePlus size={26} aria-hidden />
                  </span>
                  <span className="font-extrabold text-ink">
                    {t('bill.addPhoto', 'Tap to add screenshot')}
                  </span>
                  <span className="text-small text-muted">
                    {t('bill.photoHint', 'The photo must show the amount and the date.')}
                  </span>
                </>
              )}
            </label>
            {showErr && !file && (
              <p role="alert" className="mt-2 text-small text-danger">
                {t('bill.needPhoto', 'Please add the screenshot')}
              </p>
            )}
            <FormField className="mt-3" optional label={t('bill.reference', 'Transaction number')}>
              {(a) => (
                <Input
                  {...a}
                  value={reference}
                  maxLength={80}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="FT24..."
                />
              )}
            </FormField>
          </Step>

          <Button
            size="lg"
            variant="accent"
            className="h-14 w-full rounded-full text-[1.05rem] font-extrabold"
            loading={sending}
            disabled={methods.length === 0}
            onClick={submit}
          >
            {sending && pct > 0 && pct < 100 ? `${pct}%` : t('bill.send', 'Send payment')}
          </Button>
        </div>
      )}

      {bill.history.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-[1.05rem] font-extrabold text-ink">
            {t('bill.history', 'Past payments')}
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
            {bill.history.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                <a href={p.screenshotUrl} target="_blank" rel="noreferrer" className="shrink-0">
                  <img
                    src={p.screenshotUrl}
                    alt=""
                    className="size-11 rounded-[10px] object-cover ring-1 ring-line"
                  />
                </a>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">
                    {birr(p.amount)} · {METHOD[p.method].label}
                  </p>
                  <p className="text-small text-muted">
                    {fmtDate(p.createdAt)}
                    {p.status === 'approved' && p.periodEnd
                      ? ` · ${t('bill.until', 'until {{d}}', { d: fmtDate(p.periodEnd) })}`
                      : ''}
                    {p.status === 'rejected' && p.rejectionReason ? ` · ${p.rejectionReason}` : ''}
                  </p>
                </div>
                <PayBadge status={p.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function PayBadge({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation();
  const label = {
    pending: t('bill.bPending', 'Checking'),
    approved: t('bill.bApproved', 'Approved'),
    rejected: t('bill.bRejected', 'Not accepted'),
  }[status];
  return <StatusBadge status={status} label={label} />;
}

/* ------------------------------------------------------------------ */
/* Admin: payments to check + payment settings                         */
/* ------------------------------------------------------------------ */

type AdminTab = PaymentStatus | 'settings';

export function AdminPaymentsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<AdminTab>('pending');
  const { data: pendingCount } = useAdminPaymentsQuery({ status: 'pending', page: 1 });
  return (
    <div>
      <PageHeader
        eyebrow={t('admin.billing', 'Billing')}
        title={t('admin.payments', 'Payments')}
        sub={t('admin.paymentsSub', 'Check payment screenshots and set the monthly fees.')}
      />
      <Tabs<AdminTab>
        label={t('admin.payments', 'Payments')}
        value={tab}
        onChange={setTab}
        tabs={[
          {
            value: 'pending',
            label: t('admin.toCheck', 'To check'),
            count: pendingCount?.meta.total,
          },
          { value: 'approved', label: t('bill.bApproved', 'Approved') },
          { value: 'rejected', label: t('bill.bRejected', 'Not accepted') },
          { value: 'settings', label: t('admin.paySettings', 'Payment settings') },
        ]}
      />
      <div className="mt-4">
        {tab === 'settings' ? <PaymentSettingsForm /> : <PaymentList key={tab} status={tab} />}
      </div>
    </div>
  );
}

function PaymentList({ status }: { status: PaymentStatus }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, refetch } = useAdminPaymentsQuery({ status, page });
  const [approve, { isLoading: approving }] = useApprovePaymentMutation();
  const [reject, { isLoading: rejecting }] = useRejectPaymentMutation();
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  if (isLoading) return <Skeleton className="h-64 w-full rounded-[20px]" />;
  if (isError || !data)
    return (
      <ErrorState
        message={t('common.loadError', 'Could not load. Please try again.')}
        onRetry={refetch}
      />
    );
  if (!data.items.length)
    return (
      <EmptyState
        title={
          status === 'pending'
            ? t('admin.noPending', 'No payments to check')
            : t('admin.noPayments', 'No payments here yet')
        }
      />
    );

  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2">
        {data.items.map((p) => (
          <li key={p.id} className="flex gap-3 rounded-[20px] border border-line bg-surface p-3.5">
            <button
              type="button"
              onClick={() => setZoom(p.screenshotUrl)}
              className="shrink-0"
              aria-label={t('bill.screenshot', 'Payment screenshot')}
            >
              <img
                src={p.screenshotUrl}
                alt=""
                className="h-28 w-24 rounded-[12px] object-cover ring-1 ring-line"
              />
            </button>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-extrabold text-ink">{p.name}</p>
                  <p className="truncate text-small text-muted">
                    {p.user.fullName} · {p.user.phone}
                  </p>
                </div>
                <Badge tone={p.kind === 'shop' ? 'volt' : 'neutral'}>
                  {p.kind === 'shop'
                    ? t('admin.shop', 'Shop')
                    : t('admin.electrician', 'Electrician')}
                </Badge>
              </div>
              <p className="mt-1 text-small text-ink">
                <span className="font-extrabold">{birr(p.amount)}</span> · {METHOD[p.method].label}
                {p.reference ? ` · ${p.reference}` : ''}
              </p>
              <p className="text-small text-muted">
                {t('admin.sentOn', 'Sent {{d}}', { d: fmtDate(p.createdAt) })}
                {p.paidUntil
                  ? ` · ${t('bill.until', 'until {{d}}', { d: fmtDate(p.paidUntil) })}`
                  : ''}
              </p>
              {p.rejectionReason && <p className="text-small text-danger">{p.rejectionReason}</p>}
              <div className="mt-auto flex gap-2 pt-2">
                {p.status === 'pending' ? (
                  <>
                    <Button
                      size="sm"
                      loading={approving}
                      onClick={async () => {
                        try {
                          await approve(p.id).unwrap();
                          toast(
                            t('admin.payApproved', 'Approved. The account is open again.'),
                            'success',
                          );
                        } catch (e) {
                          toast(errorMessage(e), 'danger');
                        }
                      }}
                    >
                      <Check size={15} aria-hidden />
                      {t('admin.approve', 'Approve')}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setRejectId(p.id)}>
                      <X size={15} aria-hidden />
                      {t('admin.reject', 'Reject')}
                    </Button>
                  </>
                ) : (
                  <PayBadge status={p.status} />
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {data.meta.totalPages > 1 && (
        <div className="mt-4">
          <Pagination page={page} totalPages={data.meta.totalPages} onChange={setPage} />
        </div>
      )}
      <ReasonModal
        open={!!rejectId}
        title={t('admin.rejectPayment', 'Reject this payment')}
        confirmLabel={t('admin.reject', 'Reject')}
        loading={rejecting}
        onClose={() => setRejectId(null)}
        onConfirm={async (reason) => {
          try {
            await reject({ id: rejectId!, reason }).unwrap();
            setRejectId(null);
            toast(t('admin.payRejected', 'Payment rejected'), 'neutral');
          } catch (e) {
            toast(errorMessage(e), 'danger');
          }
        }}
      />
      <Modal
        open={!!zoom}
        onClose={() => setZoom(null)}
        title={t('bill.screenshot', 'Payment screenshot')}
        width={560}
      >
        {zoom && (
          <img src={zoom} alt="" className="max-h-[70vh] w-full rounded-[12px] object-contain" />
        )}
      </Modal>
    </>
  );
}

type SettingsForm = Omit<PaymentSettings, 'updatedAt'>;

function PaymentSettingsForm() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = usePaymentSettingsQuery();
  if (isLoading) return <Skeleton className="h-96 w-full rounded-[20px]" />;
  if (isError || !data)
    return (
      <ErrorState
        message={t('common.loadError', 'Could not load. Please try again.')}
        onRetry={refetch}
      />
    );
  return <SettingsEditor key={data.updatedAt} initial={data} />;
}

function SettingsEditor({ initial }: { initial: PaymentSettings }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [save, { isLoading }] = useSavePaymentSettingsMutation();
  const [f, setF] = useState<SettingsForm>(initial);
  const set = <K extends keyof SettingsForm>(k: K, v: SettingsForm[K]) =>
    setF((s) => ({ ...s, [k]: v }));
  const text = (
    k: 'cbeAccountName' | 'cbeAccountNumber' | 'telebirrName' | 'telebirrNumber',
    label: string,
    ph?: string,
  ) => (
    <FormField label={label} optional>
      {(a) => (
        <Input
          {...a}
          value={f[k] ?? ''}
          placeholder={ph}
          onChange={(e) => set(k, e.target.value || null)}
        />
      )}
    </FormField>
  );
  const num = (
    k: 'shopFee' | 'electricianFee' | 'periodDays' | 'reminderDays',
    label: string,
    hint?: string,
  ) => (
    <FormField label={label} hint={hint}>
      {(a) => (
        <Input
          {...a}
          type="number"
          inputMode="numeric"
          min={0}
          value={String(f[k])}
          onChange={(e) => set(k, Math.max(0, Number(e.target.value) || 0))}
        />
      )}
    </FormField>
  );
  const box = 'rounded-[20px] border border-line bg-surface p-4 md:p-5';
  return (
    <form
      className="flex max-w-3xl flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await save(f).unwrap();
          toast(t('admin.saved', 'Saved'), 'success');
        } catch (err) {
          toast(errorMessage(err), 'danger');
        }
      }}
    >
      <div
        className={cn(box, 'flex items-center gap-3', f.enabled && 'border-volt bg-volt-tint/50')}
      >
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-ink">{t('admin.payOn', 'Monthly payments')}</p>
          <p className="text-small text-ink-soft">
            {f.enabled
              ? t(
                  'admin.payOnBody',
                  'On: shops and electricians must pay to stay visible and edit.',
                )
              : t('admin.payOffBody', 'Off: everyone can use the app for free.')}
          </p>
        </div>
        <Switch
          checked={f.enabled}
          onChange={(v) => set('enabled', v)}
          label={<span className="sr-only">{t('admin.payOn', 'Monthly payments')}</span>}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className={box}>
          <p className="mb-3 flex items-center gap-2 font-extrabold text-ink">
            <Landmark size={18} className="text-volt-ink" aria-hidden /> CBE
          </p>
          <div className="flex flex-col gap-3">
            {text('cbeAccountName', t('bill.accName', 'Name'), 'Account holder')}
            {text('cbeAccountNumber', t('bill.accNumber', 'Account number'), '1000...')}
          </div>
        </div>
        <div className={box}>
          <p className="mb-3 flex items-center gap-2 font-extrabold text-ink">
            <Smartphone size={18} className="text-volt-ink" aria-hidden /> Telebirr
          </p>
          <div className="flex flex-col gap-3">
            {text('telebirrName', t('bill.accName', 'Name'), 'Account holder')}
            {text('telebirrNumber', t('bill.phoneNumber', 'Telebirr number'), '09...')}
          </div>
        </div>
      </div>

      <div className={cn(box, 'grid gap-3 sm:grid-cols-2')}>
        {num('shopFee', t('admin.shopFee', 'Shop fee (Birr per month)'))}
        {num('electricianFee', t('admin.electricianFee', 'Electrician fee (Birr per month)'))}
        {num(
          'periodDays',
          t('admin.periodDays', 'Days per payment'),
          t('admin.periodHint', 'Usually 30'),
        )}
        {num(
          'reminderDays',
          t('admin.reminderDays', 'Remind before (days)'),
          t('admin.reminderHint', 'Show a reminder this many days before it ends'),
        )}
      </div>

      <Button type="submit" size="lg" loading={isLoading} className="self-start">
        {t('admin.saveSettings', 'Save settings')}
      </Button>
    </form>
  );
}
