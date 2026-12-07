import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-volt-ink text-white hover:bg-ink',
  secondary: 'border border-line bg-surface text-volt-ink hover:border-volt hover:bg-volt-tint',
  accent: 'bg-accent text-ink hover:bg-accent-deep',
  ghost: 'text-ink-soft hover:bg-canvas hover:text-ink',
  danger: 'bg-danger text-white hover:bg-[#991b1b]',
};
const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-small gap-1.5',
  md: 'h-10 px-4 text-body gap-2',
  lg: 'h-12 px-5 text-body gap-2',
};

export const buttonClass = (
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  extra?: string,
) =>
  cn(
    'inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-150 ease-out',
    'disabled:pointer-events-none disabled:opacity-50',
    variants[variant],
    sizes[size],
    extra,
  );

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant,
  size,
  loading,
  icon,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(
        variant,
        size,
        cn('relative overflow-hidden', loading && 'disabled:opacity-90 cursor-progress', className),
      )}
      {...rest}
    >
      {loading && <span aria-hidden className="busy-sweep" />}
      {loading ? (
        <Loader2 size={16} strokeWidth={2.25} className="animate-spin" aria-hidden />
      ) : (
        icon
      )}
      {children}
      {loading && <LoadingDots className="ml-0.5" />}
    </button>
  );
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  size?: 'sm' | 'md';
  active?: boolean;
  loading?: boolean;
}

export function IconButton({
  label,
  size = 'md',
  active,
  loading,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors duration-150 hover:bg-canvas hover:text-ink disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'size-8' : 'size-10',
        active && 'text-ink',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 size={18} strokeWidth={2.25} className="animate-spin text-volt-ink" aria-hidden />
      ) : (
        children
      )}
    </button>
  );
}

/** Three bouncing dots, used inside busy buttons. */
export function LoadingDots({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('inline-flex items-center gap-[3px]', className)}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="size-[5px] rounded-full bg-current animate-[dot-bounce_1s_ease-in-out_infinite]"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}
