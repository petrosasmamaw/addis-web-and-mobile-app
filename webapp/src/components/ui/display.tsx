import { AlertCircle, ChevronRight, UserRound, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from './Button';
import { cn } from './cn';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'volt';
const tones: Record<Tone, string> = {
  neutral: 'bg-canvas text-ink-soft',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning',
  danger: 'bg-danger-tint text-danger',
  volt: 'bg-volt-tint text-volt-ink',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-label font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusTone: Record<string, Tone> = {
  pending: 'warning',
  approved: 'success',
  published: 'success',
  in_stock: 'success',
  low_stock: 'warning',
  rejected: 'danger',
  suspended: 'danger',
  out_of_stock: 'danger',
  hidden: 'neutral',
  draft: 'neutral',
  archived: 'neutral',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <Badge tone={statusTone[status] ?? 'neutral'}>
      {label ?? status.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())}
    </Badge>
  );
}

export interface ChipProps {
  children: ReactNode;
  onRemove?: () => void;
  selected?: boolean;
  onClick?: () => void;
  removeLabel?: string;
}

/** Filter chip. With onRemove it shows an x; with onClick it is a toggle. */
export function Chip({ children, onRemove, selected, onClick, removeLabel = 'Remove' }: ChipProps) {
  const base =
    'inline-flex h-8 items-center gap-1 rounded-full border px-3 text-small transition-colors duration-150';
  if (onRemove)
    return (
      <span className={cn(base, 'border-line bg-surface pr-1 text-ink')}>
        {children}
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${removeLabel} ${typeof children === 'string' ? children : ''}`}
          className="flex size-6 items-center justify-center rounded-full text-muted hover:bg-canvas hover:text-ink"
        >
          <X size={14} strokeWidth={1.75} />
        </button>
      </span>
    );
  if (onClick)
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          base,
          selected
            ? 'border-volt-ink bg-volt-ink text-white'
            : 'border-line bg-surface text-ink-soft hover:border-ink-soft/40 hover:text-ink',
        )}
      >
        {children}
      </button>
    );
  return <span className={cn(base, 'h-7 border-line text-ink-soft')}>{children}</span>;
}

export function Avatar({
  src,
  name,
  size = 40,
}: {
  src?: string | null;
  name: string;
  size?: number;
}) {
  return src ? (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      className="shrink-0 rounded-full bg-canvas object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-volt-tint font-bold text-volt-ink"
      style={{ width: size, height: size }}
    >
      <UserRound size={size * 0.55} strokeWidth={1.75} />
    </span>
  );
}

export function PriceTag({
  value,
  size = 'md',
  negotiable,
  negotiableLabel = 'Negotiable',
}: {
  value: string;
  size?: 'md' | 'lg';
  negotiable?: boolean;
  negotiableLabel?: string;
}) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span className={cn('text-volt-ink tabular', size === 'lg' ? 'text-price-lg' : 'text-price')}>
        {value}
      </span>
      {negotiable && (
        <span className="rounded-full bg-accent px-2.5 py-0.5 text-label font-bold text-ink">
          {negotiableLabel}
        </span>
      )}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block skeleton rounded-control', className)} />;
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-4 py-16 text-center">
      <p className="text-h3 text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  retryLabel = 'Retry',
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div role="alert" className="flex flex-col items-center px-4 py-16 text-center">
      <AlertCircle size={24} strokeWidth={1.75} className="text-danger" aria-hidden />
      <p className="mt-3 text-ink">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/** A number with a label and optional delta. No box: a top border separates it. */
export function Stat({
  label,
  value,
  delta,
}: {
  label: string;
  value: ReactNode;
  delta?: { value: string; positive: boolean };
}) {
  return (
    <div className="card brand-tint p-4">
      <p className="text-small text-muted">{label}</p>
      <p className="mt-1 text-h1 text-volt-ink tabular">{value}</p>
      {delta && (
        <p className={cn('text-small', delta.positive ? 'text-success' : 'text-danger')}>
          {delta.value}
        </p>
      )}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1 text-small text-muted">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight size={14} strokeWidth={1.75} aria-hidden />}
            {it.to ? (
              <Link to={it.to} className="rounded-sm hover:text-ink hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-ink-soft">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span
      role="status"
      aria-label={label}
      className="inline-block size-5 animate-spin rounded-full border-2 border-line border-t-volt-ink"
    />
  );
}
