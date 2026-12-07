import { Award, HardHat, MapPin, Search, Wrench } from 'lucide-react';
import { HeroStats } from '@/features/dashboard/common';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { pageX } from '@/components/layout/PublicShell';
import {
  Avatar,
  Breadcrumbs,
  Button,
  Chip,
  cn,
  Combobox,
  EmptyState,
  ErrorState,
  IconTile,
  Input,
  Pagination,
  SectionTitle,
  Skeleton,
  skillIcon,
  Switch,
} from '@/components/ui';
import { ContactReveal } from '@/features/product/ContactReveal';
import { errorMessage } from '@/lib/errors';
import { cloudinaryThumb, useDebounced, useDocumentMeta } from '@/lib/format';
import {
  useElectricianQuery,
  useElectriciansQuery,
  useSkillsQuery,
  type ElectricianFilters,
} from './api';
import { ElectricianRow } from './components';

export function DirectoryPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('electricians.title'), t('electricians.metaDescription'));
  const [sp, setSp] = useSearchParams();
  const filters: ElectricianFilters = useMemo(
    () => ({
      q: sp.get('q') || undefined,
      skill: sp.getAll('skill'),
      city: sp.get('city') || undefined,
      available: sp.get('available') === 'true' || undefined,
      page: Math.max(1, Number(sp.get('page')) || 1),
    }),
    [sp],
  );
  const set = (
    patch: Partial<Record<'q' | 'city' | 'available' | 'page', string | undefined>> & {
      skill?: string[];
    },
  ) =>
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        n.delete(k);
        if (Array.isArray(v)) v.forEach((x) => n.append(k, x));
        else if (v) n.set(k, v);
      }
      if (!('page' in patch)) n.delete('page');
      return n;
    });

  // Text fields: local while typing, pushed to the URL after 300 ms.
  const [q, setQ] = useState(filters.q ?? '');
  const [city, setCity] = useState(filters.city ?? '');
  const dq = useDebounced(q);
  const dcity = useDebounced(city);
  const [pushed, setPushed] = useState({ dq, dcity });
  if (pushed.dq !== dq || pushed.dcity !== dcity) {
    setPushed({ dq, dcity });
    if ((filters.q ?? '') !== dq.trim() || (filters.city ?? '') !== dcity.trim())
      set({ q: dq.trim() || undefined, city: dcity.trim() || undefined });
  }

  const skills = useSkillsQuery();
  const list = useElectriciansQuery({ ...filters, limit: 20 });
  const hasFilters = Boolean(
    filters.q || filters.city || filters.available || filters.skill?.length,
  );
  const clear = () => {
    setQ('');
    setCity('');
    setSp({});
  };

  return (
    <div className={cn(pageX, 'py-4 md:py-8')}>
      <h1 className="section-title text-h2 md:text-h1">{t('electricians.title')}</h1>
      <p className="mt-1 text-muted">{t('electricians.sub')}</p>

      <div className="card mt-4 grid gap-3 p-3 sm:grid-cols-2 md:mt-6 md:p-4 lg:grid-cols-[1fr_1fr_200px_auto] lg:items-center">
        <Input
          leading={<Search size={16} strokeWidth={1.75} />}
          aria-label={t('electricians.search')}
          placeholder={t('electricians.search')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Combobox
          label={t('electricians.skills')}
          placeholder={t('electricians.anySkill')}
          options={(skills.data ?? []).map((s) => ({ value: s.slug, label: s.name }))}
          value={filters.skill ?? []}
          onChange={(v) => set({ skill: v })}
        />
        <Input
          aria-label={t('electricians.city')}
          placeholder={t('electricians.city')}
          value={city}
          onChange={(e) => setCity(e.target.value)}
        />
        <Switch
          label={t('electricians.availableNow')}
          checked={Boolean(filters.available)}
          onChange={(v) => set({ available: v ? 'true' : undefined })}
        />
      </div>
      {(skills.data?.length ?? 0) > 0 && (
        <section className="mt-5">
          <SectionTitle as="h2">{t('electricians.skills')}</SectionTitle>
          <div className="-mx-4 mt-3 flex gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:px-0">
            <IconTile
              icon={HardHat}
              label={t('electricians.anySkill')}
              selected={!filters.skill?.length}
              onClick={() => set({ skill: [] })}
            />
            {skills.data!.map((sk) => {
              const on = filters.skill?.includes(sk.slug) ?? false;
              return (
                <IconTile
                  key={sk.slug}
                  icon={skillIcon(sk.slug)}
                  image={sk.imageUrl}
                  label={sk.name}
                  selected={on}
                  onClick={() =>
                    set({
                      skill: on
                        ? filters.skill!.filter((x) => x !== sk.slug)
                        : [...(filters.skill ?? []), sk.slug],
                    })
                  }
                />
              );
            })}
          </div>
        </section>
      )}
      {(filters.skill?.length ?? 0) > 0 && (
        <div className="flex flex-wrap gap-2 pt-4">
          {filters.skill!.map((s) => (
            <Chip
              key={s}
              removeLabel={t('filters.remove')}
              onRemove={() => set({ skill: filters.skill!.filter((x) => x !== s) })}
            >
              {skills.data?.find((x) => x.slug === s)?.name ?? s}
            </Chip>
          ))}
        </div>
      )}

      {list.isLoading ? (
        <ul className={cn('mt-4', 'grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3')}>
          {Array.from({ length: 6 }, (_, i) => (
            <li
              key={i}
              className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-3.5"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-14 rounded-full" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              <Skeleton className="h-16 w-full rounded-[14px]" />
            </li>
          ))}
        </ul>
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={list.refetch} />
      ) : !list.data?.items.length ? (
        <EmptyState
          title={t('electricians.emptyTitle')}
          body={t('electricians.emptyBody')}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clear}>
                {t('filters.clearAll')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul
            className={cn(
              'mt-4',
              'grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3',
              list.isFetching && 'opacity-60',
            )}
          >
            {list.data.items.map((e) => (
              <ElectricianRow key={e.id} e={e} />
            ))}
          </ul>
          <div className="mt-10">
            <Pagination
              page={filters.page}
              totalPages={list.data.meta.totalPages}
              onChange={(p) => set({ page: p > 1 ? String(p) : undefined })}
            />
          </div>
        </>
      )}
    </div>
  );
}

export function ElectricianPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const q = useElectricianQuery(id);
  const e = q.data;
  useDocumentMeta(
    e?.fullName,
    e
      ? `${e.headline ?? t('electricians.electrician')} · ${e.city ?? ''}. ${e.bio ?? ''}`
      : undefined,
  );

  if (q.isLoading)
    return (
      <div className={cn(pageX, 'flex gap-4 py-10')}>
        <Skeleton className="size-24 rounded-full" />
        <Skeleton className="h-10 w-64" />
      </div>
    );
  if (q.isError || !e) {
    const notFound = (q.error as { status?: number } | undefined)?.status === 404;
    return notFound ? (
      <EmptyState
        title={t('electricians.notFound')}
        action={
          <Link to="/electricians" className="text-link hover:underline">
            {t('electricians.browse')}
          </Link>
        }
      />
    ) : (
      <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} />
    );
  }

  return (
    <div className={cn(pageX, 'py-4 md:py-8')}>
      <Breadcrumbs
        items={[{ label: t('nav.electricians'), to: '/electricians' }, { label: e.fullName }]}
      />
      <div className="mt-4 grid gap-4 md:mt-6 md:gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <div className="relative overflow-hidden rounded-[28px] navy-gradient p-5 shadow-card md:p-7">
            <div className="flex items-start gap-4 md:gap-5">
              <span className="shrink-0 rounded-full ring-2 ring-accent ring-offset-2 ring-offset-ink">
                <Avatar src={cloudinaryThumb(e.avatarUrl, 192)} name={e.fullName} size={80} />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-bold tracking-[0.12em] text-accent uppercase">
                  {t('el.eyebrow', 'Electrician')}
                </p>
                <h1 className="text-h2 text-white md:text-h1">{e.fullName}</h1>
                {e.headline && <p className="mt-1 text-body text-white/75">{e.headline}</p>}
                <p
                  className={cn(
                    'mt-2 inline-flex rounded-full px-2.5 py-0.5 text-small font-semibold',
                    e.isAvailable ? 'bg-success-tint text-success' : 'bg-white/10 text-white/70',
                  )}
                >
                  {e.isAvailable ? `● ${t('electricians.available')}` : t('electricians.busy')}
                </p>
              </div>
            </div>
            <div className="mt-5">
              <HeroStats
                stats={[
                  {
                    icon: Award,
                    label: t('el.experience', 'Experience'),
                    value: e.yearsExperience
                      ? t('electricians.years', { count: e.yearsExperience })
                      : '—',
                  },
                  { icon: Wrench, label: t('electricians.skills'), value: e.skills.length },
                  { icon: MapPin, label: t('el.city', 'City'), value: e.city ?? '—' },
                ]}
              />
            </div>
          </div>
          {e.bio && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('electricians.about')}</h2>
              <p className="mt-3 whitespace-pre-line">{e.bio}</p>
            </section>
          )}
          {e.skills.length > 0 && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('electricians.skills')}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {e.skills.map((s) => (
                  <Link key={s.id} to={`/electricians?skill=${s.slug}`} className="rounded-full">
                    <Chip>{s.name}</Chip>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {e.serviceArea && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('electricians.serviceArea')}</h2>
              <p className="mt-3">{e.serviceArea}</p>
            </section>
          )}
          {e.portfolio.length > 0 && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('electricians.portfolio')}</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {e.portfolio.map((p) => (
                  <a
                    key={p.publicId}
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="aspect-square overflow-hidden rounded-[12px] brand-tint"
                  >
                    <img
                      src={cloudinaryThumb(p.url, 400)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover transition-transform duration-200 hover:scale-[1.02]"
                    />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="lg:sticky lg:top-[140px] lg:self-start">
          <ContactReveal target={{ kind: 'electricians', id: e.id }} />
        </aside>
      </div>
    </div>
  );
}
