import { Check, ChevronDown, Eye, EyeOff, type LucideIcon } from 'lucide-react';
import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from './cn';

const control =
  'w-full rounded-control border bg-surface text-ink placeholder:text-muted transition-colors duration-150 ' +
  'hover:border-volt focus-visible:border-volt-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt-tint disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted';
const ring = (invalid?: boolean) => (invalid ? 'border-danger' : 'border-line');

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  children: (ids: { id: string; 'aria-describedby'?: string; invalid: boolean }) => ReactNode;
  className?: string;
  optional?: boolean;
}

/** Label + control + hint + error. The control gets its id and aria attributes from the render prop. */
export function FormField({ label, hint, error, children, className, optional }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-label text-ink">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={`${id}-err`} role="alert" className="text-small text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  prefix?: string;
  leading?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { invalid, prefix, leading, className, ...rest },
  ref,
) {
  if (!prefix && !leading)
    return (
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(control, ring(invalid), 'h-11 px-3', className)}
        {...rest}
      />
    );
  return (
    <div className={cn('relative flex items-center', className)}>
      {leading && <span className="pointer-events-none absolute left-3 text-muted">{leading}</span>}
      {prefix && (
        <span className="pointer-events-none absolute left-3 text-body text-ink-soft tabular">
          {prefix}
        </span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(control, ring(invalid), 'h-11 pr-3', prefix ? 'pl-14' : 'pl-9')}
        {...rest}
      />
    </div>
  );
});

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputProps, 'type'>>(
  function PasswordInput({ invalid, className, ...rest }, ref) {
    const [show, setShow] = useState(false);
    return (
      <div className={cn('relative', className)}>
        <input
          ref={ref}
          type={show ? 'text' : 'password'}
          aria-invalid={invalid || undefined}
          className={cn(control, ring(invalid), 'h-11 pr-10 pl-3')}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-control text-muted hover:text-ink"
        >
          {show ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
        </button>
      </div>
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ invalid, className, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(control, ring(invalid), 'px-3 py-2', className)}
      {...rest}
    />
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  options: { value: string; label: string }[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, options, placeholder, className, ...rest },
  ref,
) {
  return (
    <div className={cn('relative', className)}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(control, ring(invalid), 'h-11 appearance-none pr-9 pl-3')}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
        aria-hidden
      />
    </div>
  );
});

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  description?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, className, ...rest },
  ref,
) {
  return (
    <label
      className={cn(
        'group flex cursor-pointer items-start gap-2.5 text-body text-ink-soft has-disabled:cursor-not-allowed has-disabled:opacity-50',
        className,
      )}
    >
      <span className="relative mt-1 flex size-4 shrink-0">
        <input
          ref={ref}
          type="checkbox"
          className="peer size-4 appearance-none rounded-[4px] border border-line bg-surface transition-colors checked:border-ink checked:bg-ink group-hover:border-ink-soft/50"
          {...rest}
        />
        <Check
          size={12}
          strokeWidth={2.5}
          className="pointer-events-none absolute inset-0.5 hidden text-white peer-checked:block"
          aria-hidden
        />
      </span>
      <span>
        {label}
        {description && <span className="block text-small text-muted">{description}</span>}
      </span>
    </label>
  );
});

export interface SwitchProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2.5 text-body text-ink-soft has-disabled:cursor-not-allowed has-disabled:opacity-50">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150',
          checked ? 'bg-ink' : 'bg-line hover:bg-[#d5d8de]',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform duration-150',
            checked && 'translate-x-4',
          )}
        />
      </button>
      {label}
    </label>
  );
}

export interface RadioGroupProps<T extends string> {
  name: string;
  value: T | undefined;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: string;
}

export function RadioGroup<T extends string>({
  name,
  value,
  onChange,
  options,
  label,
}: RadioGroupProps<T>) {
  return (
    <fieldset className="flex flex-col gap-2">
      {label && <legend className="mb-1 text-label text-ink">{label}</legend>}
      {options.map((o) => (
        <label
          key={o.value}
          className="flex cursor-pointer items-center gap-2.5 text-body text-ink-soft"
        >
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
            className="size-4 appearance-none rounded-full border border-line bg-surface transition-colors checked:border-[5px] checked:border-ink hover:border-ink-soft/50"
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Segmented control: one choice from a few, e.g. the register role. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: Omit<RadioGroupProps<T>, 'name'> & { label: string }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col rounded-control bg-canvas p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-8 rounded-[6px] text-small font-medium transition-colors duration-150',
            value === o.value
              ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(17_19_24/0.08)]'
              : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Icon tiles for a short single choice (same look as the app): navy + lemon when selected. */
export function ChoiceTiles<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T | undefined;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon: LucideIcon }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-2">
      {options.map(({ value: v, label: l, icon: Icon }) => {
        const on = value === v;
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(v)}
            className={cn(
              'flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-control border px-2 py-2.5 text-small font-semibold transition-colors duration-150',
              on
                ? 'border-ink navy-gradient text-white shadow-[0_6px_14px_rgb(16_29_73/0.22)]'
                : 'border-line bg-surface text-ink-soft hover:border-volt hover:bg-volt-tint',
            )}
          >
            <Icon
              size={20}
              strokeWidth={2}
              className={on ? 'text-accent' : 'text-volt-ink'}
              aria-hidden
            />
            {l}
          </button>
        );
      })}
    </div>
  );
}
