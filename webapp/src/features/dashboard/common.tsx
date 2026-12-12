import { AlertTriangle, Ban, Clock, Zap, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';
import { Button, FormField, Modal, Textarea } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks';
import { useMeQuery } from '@/features/auth/api';
import type { ReviewStatus } from '@/lib/types';

/** Navy page hero, same as the app's dashboard heroes. Primary buttons inside turn lemon. */
export function PageHeader({
  title,
  sub,
  eyebrow,
  actions,
  children,
}: {
  title: string;
  sub?: ReactNode;
  eyebrow?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative mb-5 overflow-hidden rounded-[28px] navy-gradient px-5 py-5 text-white shadow-card md:mb-6 md:px-7 md:py-6">
      <Zap
        aria-hidden
        strokeWidth={1.25}
        className="pointer-events-none absolute -top-6 -right-6 size-40 text-white/5"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-bold tracking-[0.12em] text-accent uppercase">
              {eyebrow}
            </p>
          )}
          <h1 className="text-h2 font-extrabold text-white md:text-h1">{title}</h1>
          {sub && <p className="mt-1 text-white/70">{sub}</p>}
        </div>
        {actions && (
          <div className="flex flex-wrap gap-2 [&_.bg-volt-ink]:bg-accent [&_.bg-volt-ink]:text-ink">
            {actions}
          </div>
        )}
      </div>
      {children && <div className="relative mt-5">{children}</div>}
    </div>
  );
}

/** Glass stat tiles for a [PageHeader] or other navy hero. */
export function HeroStats({
  stats,
}: {
  stats: { icon: LucideIcon; label: string; value: ReactNode }[];
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-2 md:max-w-xl">
      {stats.map(({ icon: Icon, label, value }) => (
        <div key={label} className="rounded-[16px] bg-white/10 px-3 py-2.5 ring-1 ring-white/10">
          <Icon size={16} strokeWidth={2} className="text-accent" aria-hidden />
          <p className="mt-1 text-[1.15rem] leading-tight font-extrabold text-white tabular">
            {value}
          </p>
          <p className="text-[11.5px] text-white/65">{label}</p>
        </div>
      ))}
    </div>
  );
}

/** The signed-in shop's or electrician's review status (kept fresh through /auth/me). */
export function useReviewStatus(): {
  status: ReviewStatus | null;
  reason: string | null;
  kind: 'shop' | 'electrician' | null;
} {
  const { user } = useAuth();
  useMeQuery(undefined, {
    skip: !user,
    refetchOnMountOrArgChange: 180,
    refetchOnFocus: false,
  });
  const r = user?.shop ?? user?.electrician;
  return {
    status: r?.status ?? null,
    reason: r?.rejectionReason ?? null,
    kind: user?.shop ? 'shop' : user?.electrician ? 'electrician' : null,
  };
}

/** Full-width banner at the top of the dashboard for pending / rejected / suspended accounts. */
export function StatusBanner() {
  const { t } = useTranslation();
  const { status, reason, kind } = useReviewStatus();
  if (!kind || !status || status === 'approved') return null;
  const editTo = kind === 'shop' ? '/dashboard/shop' : '/dashboard/profile';
  const tone =
    status === 'pending' ? 'border-warning/30 bg-warning-tint' : 'border-danger/30 bg-danger-tint';
  const Icon = status === 'pending' ? Clock : status === 'rejected' ? AlertTriangle : Ban;
  return (
    <div
      role="status"
      className={`flex flex-wrap items-start gap-3 border-b px-4 py-3 md:px-8 ${tone}`}
    >
      <Icon
        size={18}
        strokeWidth={1.75}
        className={status === 'pending' ? 'mt-0.5 text-warning' : 'mt-0.5 text-danger'}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">
          {t(`review.${status}.title`, { kind: t(`review.kind.${kind}`) })}
        </p>
        <p className="text-small text-ink-soft">{t(`review.${status}.body`)}</p>
        {reason && status !== 'pending' && (
          <p className="mt-1 text-small text-ink">
            <span className="font-medium">{t('review.reason')}:</span> {reason}
          </p>
        )}
      </div>
      {status === 'rejected' && (
        <Link to={editTo} className="self-center text-small font-medium text-link hover:underline">
          {t('review.resubmit')}
        </Link>
      )}
    </div>
  );
}

/** Product create/edit routes: only for approved shops (the API blocks too). */
export function RequireApproved({ children }: { children: ReactNode }) {
  const { status } = useReviewStatus();
  if (status && status !== 'approved')
    return <Navigate to="/dashboard" replace state={{ blocked: true }} />;
  return children;
}

/** Modal asking for a required reason (reject / suspend / hide). */
export function ReasonModal({
  open,
  title,
  confirmLabel,
  onClose,
  onConfirm,
  loading,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const invalid = reason.trim().length < 3;
  const close = () => {
    setReason('');
    setTouched(false);
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="danger"
            loading={loading}
            onClick={() => {
              setTouched(true);
              if (!invalid) onConfirm(reason.trim());
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <FormField
        label={t('review.reason')}
        hint={t('review.reasonHint')}
        error={touched && invalid ? t('review.reasonRequired') : undefined}
      >
        {(a) => (
          <Textarea
            {...a}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
        )}
      </FormField>
    </Modal>
  );
}

export const fmtDate = (d: string | null | undefined) =>
  d
    ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    : '—';
