import { Award, ChevronRight, Map as MapIcon, MapPin, Wrench, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Avatar, cn } from '@/components/ui';
import { cloudinaryThumb } from '@/lib/format';
import type { ElectricianCard } from '@/lib/types';

// Same look as the app's electrician cards: white card, glacier-tint band at the top,
// lemon-to-glacier ring around the photo, navy text, lemon highlight.
const cardShell =
  'group relative overflow-hidden rounded-[20px] border border-line bg-surface shadow-[0_6px_14px_rgb(16_29_73/0.06)] transition-shadow hover:shadow-card';
const band =
  'pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-volt-tint to-transparent';

function RingAvatar({ e, size, dot }: { e: ElectricianCard; size: number; dot: number }) {
  return (
    <span className="relative inline-block shrink-0">
      <span className="block rounded-full bg-gradient-to-r from-accent to-volt p-[3px]">
        <span className="block rounded-full bg-surface p-[2px]">
          <Avatar src={cloudinaryThumb(e.avatarUrl, size * 2)} name={e.fullName} size={size} />
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          'absolute right-0.5 bottom-0.5 rounded-full border-[3px] border-surface',
          e.isAvailable ? 'bg-[#22c55e]' : 'bg-muted',
        )}
        style={{ width: dot, height: dot }}
      />
    </span>
  );
}

function Pill({ icon: Icon, text, accent }: { icon: LucideIcon; text: string; accent?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold',
        accent ? 'bg-accent text-ink' : 'bg-volt-tint text-volt-ink',
      )}
    >
      <Icon size={12} strokeWidth={2.25} aria-hidden className="shrink-0" />
      <span className="truncate">{text}</span>
    </span>
  );
}

/** Compact card for the home page's electricians row (one scrolling row, like the app). */
export function ElectricianTile({ e }: { e: ElectricianCard }) {
  const { t } = useTranslation();
  return (
    <Link
      to={`/electricians/${e.id}`}
      className={cn(cardShell, 'block w-[190px] shrink-0 snap-start md:w-[210px]')}
    >
      <span className={cn(band, 'h-[62px]')} />
      <span className="relative flex flex-col items-center px-3 pt-4 pb-3.5 text-center">
        <RingAvatar e={e} size={62} dot={16} />
        <span className="mt-2.5 w-full truncate text-[15px] font-extrabold text-ink group-hover:text-volt-ink">
          {e.fullName}
        </span>
        <span className="mt-0.5 w-full truncate text-[12px] text-muted">
          {e.headline ?? t('electricians.role', 'Electrician')}
        </span>
        <span className="mt-3 flex max-w-full justify-center gap-1.5">
          {e.city && <Pill icon={MapPin} text={e.city} />}
          {e.yearsExperience != null && (
            <Pill
              icon={Award}
              text={t('electricians.yrsShort', '{{n}} yrs', { n: e.yearsExperience })}
              accent
            />
          )}
        </span>
      </span>
    </Link>
  );
}

function Fact({ icon: Icon, value, label }: { icon: LucideIcon; value: string; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center px-1">
      <Icon size={17} strokeWidth={2} className="text-volt-ink" aria-hidden />
      <span className="mt-0.5 max-w-full truncate text-[13px] font-extrabold text-ink">
        {value}
      </span>
      <span className="text-[10.5px] text-muted">{label}</span>
    </span>
  );
}

/** Directory card: same look as the app's Electricians page card. */
export function ElectricianRow({ e }: { e: ElectricianCard }) {
  const { t } = useTranslation();
  const shown = e.skills.slice(0, 3);
  const more = e.skills.length - shown.length;
  return (
    <li>
      <Link to={`/electricians/${e.id}`} className={cn(cardShell, 'flex h-full flex-col p-3.5')}>
        <span className={cn(band, 'h-[70px]')} />
        <span className="relative flex items-center gap-3">
          <RingAvatar e={e} size={48} dot={14} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15.5px] font-extrabold text-ink group-hover:text-volt-ink">
              {e.fullName}
            </span>
            <span className="block truncate text-[12.5px] text-muted">
              {e.headline ?? t('electricians.role', 'Electrician')}
            </span>
          </span>
          <span
            className={cn(
              'shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-extrabold',
              e.isAvailable
                ? 'border-success/25 bg-success-tint text-success'
                : 'border-line bg-canvas text-muted',
            )}
          >
            {e.isAvailable ? t('electricians.available') : t('electricians.busy')}
          </span>
        </span>

        <span className="relative mt-3 flex items-center rounded-[14px] border border-line bg-surface py-2.5">
          <Fact
            icon={Award}
            value={
              e.yearsExperience == null
                ? '—'
                : t('electricians.yrsShort', '{{n}} yrs', { n: e.yearsExperience })
            }
            label={t('electricians.experience', 'Experience')}
          />
          <span className="h-[34px] w-px bg-volt/45" />
          <Fact icon={MapPin} value={e.city ?? '—'} label={t('electricians.city', 'City')} />
          <span className="h-[34px] w-px bg-volt/45" />
          <Fact
            icon={Wrench}
            value={String(e.skills.length)}
            label={t('electricians.skills', 'Skills')}
          />
        </span>

        {shown.length > 0 && (
          <span className="relative mt-3 flex flex-wrap gap-1.5">
            {shown.map((s) => (
              <span
                key={s.id}
                className="rounded-full bg-volt-tint px-2.5 py-1 text-[11.5px] font-bold text-volt-ink"
              >
                {s.name}
              </span>
            ))}
            {more > 0 && (
              <span className="rounded-full bg-accent px-2.5 py-1 text-[11.5px] font-extrabold text-ink">
                {t('electricians.moreSkills', '+{{n}} more', { n: more })}
              </span>
            )}
          </span>
        )}

        <span className="relative mt-auto flex items-center gap-2 pt-3">
          <MapIcon size={15} className="shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-small text-muted">
            {e.serviceArea
              ? t('electricians.serves', 'Serves {{area}}', { area: e.serviceArea })
              : t('electricians.noArea', 'Service area not set')}
          </span>
          <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-ink py-1.5 pr-2 pl-3 text-[12px] font-extrabold text-white">
            {t('electricians.view', 'View')}
            <ChevronRight size={18} className="text-accent" aria-hidden />
          </span>
        </span>
      </Link>
    </li>
  );
}
