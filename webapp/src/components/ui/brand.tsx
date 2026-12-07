import {
  ArrowRight,
  BatteryCharging,
  Box,
  Building2,
  Cable,
  Cctv,
  Check,
  CircuitBoard,
  ClipboardCheck,
  Cog,
  EvCharger,
  Factory,
  Hammer,
  HardHat,
  House,
  Lightbulb,
  Network,
  Plug,
  Refrigerator,
  Shapes,
  ShieldCheck,
  SolarPanel,
  Sun,
  ToggleRight,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cloudinaryThumb } from '@/lib/format';
import { cn } from './cn';

/** Round bolt mark + ELECTRO / MARKET wordmark, as in the mobile app header. */
export function BrandLogo({
  appName,
  inverted,
  className,
}: {
  appName: string;
  inverted?: boolean;
  className?: string;
}) {
  const [first, ...rest] = appName.toUpperCase().split(' ');
  return (
    <Link
      to="/"
      aria-label={appName}
      className={cn('flex shrink-0 items-center gap-2 rounded-full', className)}
    >
      <span
        className={cn(
          'flex size-10 items-center justify-center rounded-full border-2',
          inverted
            ? 'border-accent bg-white/10 text-accent'
            : 'border-volt-ink bg-surface text-volt-ink',
        )}
      >
        <Zap size={22} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'text-[16px] font-black tracking-[0.03em]',
            inverted ? 'text-white' : 'text-volt-ink',
          )}
        >
          {first}
        </span>
        {rest.length > 0 && (
          <span
            className={cn(
              'mt-[3px] text-[9.5px] font-extrabold tracking-[0.3em]',
              inverted ? 'text-volt' : 'text-ink',
            )}
          >
            {rest.join(' ')}
          </span>
        )}
      </span>
    </Link>
  );
}

/** Heading with the brand bar, optional "See all" style action on the right. */
export function SectionTitle({
  children,
  action,
  as: Tag = 'h2',
  className,
}: {
  children: ReactNode;
  action?: { label: string; to: string };
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <Tag className="section-title text-h3 md:text-h2">{children}</Tag>
      {action && (
        <Link
          to={action.to}
          className="flex shrink-0 items-center gap-1 text-small font-bold text-volt-ink hover:underline"
        >
          {action.label} <ArrowRight size={16} strokeWidth={2} aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Rounded square with a tinted background and a brand-coloured icon. */
export function TintIcon({
  icon: Icon,
  size = 36,
  className,
}: {
  icon: LucideIcon;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-volt-tint text-volt-ink',
        className,
      )}
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
    >
      <Icon size={size * 0.5} strokeWidth={2} aria-hidden />
    </span>
  );
}

/** Image-style tile: tinted icon area on top, label below. Used for categories and skills. */
export function IconTile({
  icon: Icon,
  image,
  label,
  to,
  onClick,
  selected,
  className,
}: {
  icon: LucideIcon;
  /** Cover image; the icon is shown when there is none. */
  image?: string | null;
  label: string;
  to?: string;
  onClick?: () => void;
  selected?: boolean;
  className?: string;
}) {
  const body = (
    <>
      {image ? (
        <span className="relative block h-[66px] w-full overflow-hidden bg-volt-tint">
          <img
            src={cloudinaryThumb(image, 240)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
          {selected && (
            <span className="absolute inset-0 flex items-center justify-center bg-ink/55 text-accent">
              <Check size={26} strokeWidth={2.5} aria-hidden />
            </span>
          )}
        </span>
      ) : (
        <span
          className={cn(
            'flex h-[66px] w-full items-center justify-center',
            selected
              ? 'bg-gradient-to-r from-volt-ink to-ink text-accent'
              : 'brand-tint text-volt-ink',
          )}
        >
          <Icon size={30} strokeWidth={1.75} aria-hidden />
        </span>
      )}
      <span className="flex min-h-[34px] items-center justify-center px-1.5 py-1.5 text-center text-[12px] leading-tight font-bold text-ink">
        <span className="line-clamp-2">{label}</span>
      </span>
    </>
  );
  const cls = cn(
    'flex w-[100px] shrink-0 flex-col overflow-hidden rounded-[14px] bg-surface transition-shadow duration-150 hover:shadow-card',
    selected ? 'border-2 border-volt-ink' : 'border border-line',
    className,
  );
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** Category icon name (from the API) → icon. Same mapping as the mobile app. */
export function categoryIcon(name?: string | null): LucideIcon {
  switch (name) {
    case 'lightbulb':
      return Lightbulb;
    case 'cable':
      return Cable;
    case 'plug':
      return Plug;
    case 'toggle-right':
      return ToggleRight;
    case 'shield-check':
      return ShieldCheck;
    case 'sun':
      return Sun;
    case 'cctv':
      return Cctv;
    case 'battery-charging':
      return BatteryCharging;
    case 'network':
      return Network;
    case 'cog':
      return Cog;
    case 'wrench':
      return Wrench;
    case 'box':
      return Box;
    default:
      return Shapes;
  }
}

/** Skill slug → icon. Same mapping as the mobile app. */
export function skillIcon(slug: string): LucideIcon {
  const has = (k: string) => slug.includes(k);
  if (has('solar')) return SolarPanel;
  if (has('generator') || has('backup')) return BatteryCharging;
  if (has('ev-charger')) return EvCharger;
  if (has('network') || has('data')) return Network;
  if (has('commercial')) return Building2;
  if (has('panel') || has('board')) return CircuitBoard;
  if (has('lighting-installation')) return Lightbulb;
  if (has('cctv') || has('security')) return Cctv;
  if (has('motor')) return Cog;
  if (has('appliance')) return Refrigerator;
  if (has('earthing') || has('lightning')) return Zap;
  if (has('inspection') || has('testing')) return ClipboardCheck;
  if (has('maintenance')) return Hammer;
  if (has('industrial')) return Factory;
  if (has('house')) return House;
  return HardHat;
}
