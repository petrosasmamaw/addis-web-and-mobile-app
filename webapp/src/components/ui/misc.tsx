import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn';

/* ---------- Tabs (underline) ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const onKey = (e: KeyboardEvent, i: number) => {
    const next =
      e.key === 'ArrowRight'
        ? tabs[(i + 1) % tabs.length]
        : e.key === 'ArrowLeft'
          ? tabs[(i - 1 + tabs.length) % tabs.length]
          : undefined;
    if (next) {
      onChange(next.value);
      (
        e.currentTarget.parentElement?.querySelector(
          `[data-tab="${next.value}"]`,
        ) as HTMLElement | null
      )?.focus();
    }
  };
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-6 overflow-x-auto border-b border-line"
    >
      {tabs.map((t, i) => (
        <button
          key={t.value}
          data-tab={t.value}
          role="tab"
          type="button"
          aria-selected={value === t.value}
          tabIndex={value === t.value ? 0 : -1}
          onClick={() => onChange(t.value)}
          onKeyDown={(e) => onKey(e, i)}
          className={cn(
            '-mb-px flex h-11 items-center gap-2 border-b-2 text-body font-medium whitespace-nowrap transition-colors duration-150',
            value === t.value
              ? 'border-volt-ink font-bold text-volt-ink'
              : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="text-small text-muted tabular">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- Toast ---------- */
export interface ToastItem {
  id: number;
  message: string;
  tone?: 'neutral' | 'danger' | 'success';
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-control py-2.5 pr-2 pl-4 text-body text-white shadow-pop',
            t.tone === 'danger' ? 'bg-danger' : 'bg-ink',
          )}
        >
          {t.tone === 'success' && <Check size={16} strokeWidth={1.75} aria-hidden />}
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => onDismiss(t.id)}
            className="flex size-7 items-center justify-center rounded-[6px] text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X size={14} strokeWidth={1.75} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/* ---------- Pagination ---------- */
function pageList(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1]! > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  const btn =
    'flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-body tabular transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40';
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1">
      <button
        type="button"
        className={cn(btn, 'text-ink-soft hover:bg-canvas')}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft size={18} strokeWidth={1.75} />
      </button>
      {pageList(page, totalPages).map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1 text-muted">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onChange(p)}
            className={cn(
              btn,
              p === page ? 'bg-volt-ink text-white' : 'text-ink-soft hover:bg-canvas',
            )}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        className={cn(btn, 'text-ink-soft hover:bg-canvas')}
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight size={18} strokeWidth={1.75} />
      </button>
    </nav>
  );
}

/* ---------- ImageGallery ---------- */
export function ImageGallery({
  images,
  alt,
  emptyLabel = 'No photos yet',
}: {
  images: { id: string; src: string; thumb: string }[];
  alt: string;
  emptyLabel?: string;
}) {
  const [i, setI] = useState(0);
  const current = images[Math.min(i, images.length - 1)];
  if (!current)
    return (
      <div className="card brand-tint flex aspect-square items-center justify-center text-muted">
        {emptyLabel}
      </div>
    );
  return (
    <div className="flex flex-col gap-3">
      <div className="card brand-tint aspect-square overflow-hidden">
        <img src={current.src} alt={alt} className="size-full object-contain" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setI(idx)}
              aria-label={`Photo ${idx + 1} of ${images.length}`}
              aria-current={idx === i || undefined}
              className={cn(
                'size-16 shrink-0 overflow-hidden rounded-control border-2 bg-canvas transition-colors',
                idx === i ? 'border-volt-ink' : 'border-transparent hover:border-line',
              )}
            >
              <img src={img.thumb} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- DataTable (compact, sticky header) ---------- */
export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: 'left' | 'right';
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  empty?: ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-small">
        <thead className="sticky top-0 bg-surface">
          <tr className="border-b border-line">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  'h-10 px-3 font-medium whitespace-nowrap text-muted',
                  c.align === 'right' ? 'text-right' : 'text-left',
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} className="border-b border-line last:border-0 hover:bg-canvas/60">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    'h-12 px-3 text-ink-soft',
                    c.align === 'right' && 'text-right tabular',
                    c.className,
                  )}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && empty}
    </div>
  );
}

/* ---------- Combobox (multi-select, e.g. skills) ---------- */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Select…',
  label,
}: {
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      setOpen(true);
      setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
    else if (e.key === 'Enter' && open && shown[active]) toggle(shown[active].value);
    else if (e.key === 'Escape') setOpen(false);
    else return;
    e.preventDefault();
  };
  const selectedLabels = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  return (
    <div ref={wrap} className="relative">
      <div className="flex h-10 items-center rounded-control border border-line bg-surface pr-2 transition-colors hover:border-ink-soft/40 focus-within:border-link">
        <input
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKey}
          placeholder={selectedLabels.length ? selectedLabels.join(', ') : placeholder}
          className="h-full min-w-0 flex-1 rounded-control bg-transparent px-3 text-body text-ink placeholder:text-ink-soft focus-visible:outline-none"
        />
        {value.length > 0 && (
          <span className="mr-1 rounded-[6px] bg-canvas px-1.5 text-small text-ink-soft tabular">
            {value.length}
          </span>
        )}
        <ChevronDown size={16} strokeWidth={1.75} className="text-muted" aria-hidden />
      </div>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-multiselectable
          className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-control border border-line bg-surface py-1 shadow-pop"
        >
          {shown.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={value.includes(o.value)}
              onMouseDown={(e) => {
                e.preventDefault();
                toggle(o.value);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex cursor-pointer items-center justify-between px-3 py-2 text-body text-ink',
                i === active && 'bg-canvas',
              )}
            >
              {o.label}
              {value.includes(o.value) && <Check size={16} strokeWidth={1.75} aria-hidden />}
            </li>
          ))}
          {!shown.length && <li className="px-3 py-2 text-muted">No matches</li>}
        </ul>
      )}
    </div>
  );
}
