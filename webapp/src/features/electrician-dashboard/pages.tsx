import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, Gauge, ImagePlus, Images, Loader2, Pencil, Trash2, Wrench } from 'lucide-react';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { z } from 'zod';
import { useToast } from '@/app/toast';
import {
  Avatar,
  Button,
  buttonClass,
  Combobox,
  ErrorState,
  FormField,
  Input,
  Skeleton,
  StatusBadge,
  Switch,
  Textarea,
} from '@/components/ui';
import {
  upload,
  useDeletePortfolioMutation,
  useMyElectricianQuery,
  useUpdateElectricianMutation,
} from '@/features/dashboard/api';
import { HeroStats, PageHeader } from '@/features/dashboard/common';
import { useSkillsQuery } from '@/features/electricians/api';
import type { MyElectrician } from '@/lib/dashTypes';
import { applyFieldErrors, errorMessage } from '@/lib/errors';
import { cloudinaryThumb, useDocumentMeta } from '@/lib/format';

const MAX_PORTFOLIO = 10;

function useMe() {
  return useMyElectricianQuery();
}

function completeness(e: MyElectrician) {
  const checks = [
    Boolean(e.avatarUrl),
    Boolean(e.headline),
    Boolean(e.bio),
    e.yearsExperience != null,
    Boolean(e.serviceArea),
    e.skills.length > 0,
    e.portfolio.length > 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

export function ElectricianOverviewPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('dash.overview', 'Overview'));
  const toast = useToast();
  const q = useMe();
  const [save, saving] = useUpdateElectricianMutation();
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError || !q.data)
    return <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} />;
  const e = q.data;
  const pct = completeness(e);
  return (
    <>
      <PageHeader
        title={e.fullName}
        eyebrow={t('el.eyebrow', 'Electrician')}
        sub={e.headline ?? t('el.noHeadline', 'Add a headline so customers know what you do.')}
        actions={
          <Link to="/dashboard/profile" className={buttonClass('secondary', 'md')}>
            <Pencil size={16} strokeWidth={2} aria-hidden /> {t('el.editProfile', 'Edit profile')}
          </Link>
        }
      >
        <HeroStats
          stats={[
            { icon: Gauge, label: t('el.completeness', 'Profile completeness'), value: `${pct}%` },
            { icon: Wrench, label: t('el.skills', 'Skills'), value: e.skills.length },
            { icon: Images, label: t('el.portfolio', 'Work photos'), value: e.portfolio.length },
          ]}
        />
      </PageHeader>
      <div className="grid max-w-3xl gap-4">
        <section className="card flex flex-wrap items-center justify-between gap-4 p-4 md:p-5">
          <div>
            <h2 className="text-h3">{t('el.availability', 'Availability')}</h2>
            <p className="text-small text-muted">
              {t(
                'el.availabilityHint',
                'Customers can filter for electricians who are available now.',
              )}
            </p>
          </div>
          <Switch
            checked={e.isAvailable}
            disabled={saving.isLoading}
            label={
              e.isAvailable
                ? t('el.available', 'Available for work')
                : t('el.unavailable', 'Not available')
            }
            onChange={(v) =>
              void save({ isAvailable: v })
                .unwrap()
                .catch((err: unknown) => toast(errorMessage(err), 'danger'))
            }
          />
        </section>
        <section className="card flex flex-wrap items-center justify-between gap-4 p-4 md:p-5">
          <div>
            <h2 className="text-h3">{t('el.reviewStatus', 'Review status')}</h2>
            <p className="text-small text-muted">
              {e.status === 'approved'
                ? t('el.listed', 'Your profile is listed in the directory.')
                : t('el.notListed', 'Your profile is not listed until it is approved.')}
            </p>
          </div>
          <StatusBadge status={e.status} label={t(`rstatus.${e.status}`)} />
        </section>
        <section className="card p-4 md:p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-h3">{t('el.completeness', 'Profile completeness')}</h2>
            <span className="tabular text-ink">{pct}%</span>
          </div>
          <div
            className="mt-2 h-1.5 rounded-full bg-canvas"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('el.completeness', 'Profile completeness')}
          >
            <div className="h-full rounded-full navy-gradient" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-small">
            <Link to="/dashboard/profile" className="font-medium text-link hover:underline">
              {t('el.editProfile', 'Edit profile')}
            </Link>
            {e.status === 'approved' && (
              <Link to={`/electricians/${e.id}`} className="text-link hover:underline">
                {t('dash.viewPublic', 'View public page')}
              </Link>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

const schema = z.object({
  headline: z.string().trim().min(3, 'Enter at least 3 characters').max(160),
  bio: z.string().trim().max(3000),
  yearsExperience: z
    .string()
    .trim()
    .refine((v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 60), 'Enter 0–60 years'),
  serviceArea: z.string().trim().min(2, 'Enter where you work').max(200),
  skillIds: z.array(z.string()).max(20, 'Choose up to 20 skills'),
});
type Values = z.infer<typeof schema>;

export function ElectricianProfilePage() {
  const { t } = useTranslation();
  useDocumentMeta(t('el.profile', 'Profile'));
  const q = useMe();
  if (q.isLoading) return <Skeleton className="h-96 w-full" />;
  if (q.isError || !q.data)
    return <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} />;
  return <ProfileForm key={q.data.id} e={q.data} />;
}

function ProfileForm({ e }: { e: MyElectrician }) {
  const { t } = useTranslation();
  const toast = useToast();
  const skills = useSkillsQuery();
  const [save] = useUpdateElectricianMutation();
  const [delPortfolio, delState] = useDeletePortfolioMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const [avatarPct, setAvatarPct] = useState<number | null>(null);
  const [portPct, setPortPct] = useState<number | null>(null);
  const avatarIn = useRef<HTMLInputElement>(null);
  const portIn = useRef<HTMLInputElement>(null);
  const toValues = (x: MyElectrician): Values => ({
    headline: x.headline ?? '',
    bio: x.bio ?? '',
    yearsExperience: x.yearsExperience != null ? String(x.yearsExperience) : '',
    serviceArea: x.serviceArea ?? '',
    skillIds: x.skills.map((s) => String(s.id)),
  });
  const { register, control, handleSubmit, setError, formState, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(e),
  });
  const fe = formState.errors;

  const send = async (
    path: string,
    field: 'image' | 'images',
    files: File[],
    set: (n: number | null) => void,
  ) => {
    if (files.some((f) => f.size > 5 * 1024 * 1024))
      return toast(t('dash.imgTooBig', 'Images must be 5 MB or smaller.'), 'danger');
    set(0);
    try {
      await upload(path, field, files, ['MyElectrician', 'Me', 'Electrician'], set);
      toast(t('dash.imgSaved', 'Image updated'), 'success');
    } catch (err) {
      toast(
        errorMessage(err, t('dash.uploadFailed', 'Upload failed. Please try again.')),
        'danger',
      );
    } finally {
      set(null);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={t('el.eyebrow', 'Electrician')}
        title={t('el.profile', 'Profile')}
        sub={
          e.status === 'rejected'
            ? t('el.resubmitHint', 'Saving your changes sends your profile back for review.')
            : undefined
        }
      />
      <div className="flex max-w-2xl flex-col gap-8">
        <div className="flex items-center gap-4">
          <Avatar src={cloudinaryThumb(e.avatarUrl, 160)} name={e.fullName} size={72} />
          <Button
            variant="secondary"
            size="sm"
            icon={<Camera size={16} strokeWidth={1.75} />}
            loading={avatarPct !== null}
            onClick={() => avatarIn.current?.click()}
          >
            {avatarPct !== null ? `${avatarPct}%` : t('el.changePhoto', 'Change photo')}
          </Button>
          <input
            ref={avatarIn}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              ev.target.value = '';
              if (f) void send('/electrician/me/avatar', 'image', [f], setAvatarPct);
            }}
          />
        </div>

        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={handleSubmit(async (v) => {
            setBanner(null);
            try {
              const r = await save({
                headline: v.headline,
                bio: v.bio || null,
                yearsExperience: v.yearsExperience === '' ? null : Number(v.yearsExperience),
                serviceArea: v.serviceArea,
                skillIds: v.skillIds.map(Number),
              }).unwrap();
              reset(toValues(r));
              toast(t('dash.saved', 'Changes saved'), 'success');
            } catch (err) {
              setBanner(
                applyFieldErrors(err, setError, [
                  'headline',
                  'bio',
                  'yearsExperience',
                  'serviceArea',
                  'skillIds',
                ]),
              );
            }
          })}
        >
          {banner && (
            <p
              role="alert"
              className="rounded-control bg-danger-tint px-3 py-2 text-small text-danger"
            >
              {banner}
            </p>
          )}
          <FormField
            label={t('el.headline', 'Headline')}
            hint={t('el.headlineHint', 'e.g. Residential wiring and solar installs')}
            error={fe.headline?.message}
          >
            {(a) => <Input {...a} {...register('headline')} />}
          </FormField>
          <FormField label={t('el.skills', 'Skills')} error={fe.skillIds?.message}>
            {() => (
              <Controller
                control={control}
                name="skillIds"
                render={({ field }) => (
                  <Combobox
                    label={t('el.skills', 'Skills')}
                    placeholder={t('el.skillsPh', 'Search skills…')}
                    options={(skills.data ?? []).map((s) => ({
                      value: String(s.id),
                      label: s.name,
                    }))}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
            <FormField
              label={t('el.years', 'Years of experience')}
              optional
              error={fe.yearsExperience?.message}
            >
              {(a) => <Input {...a} {...register('yearsExperience')} inputMode="numeric" />}
            </FormField>
            <FormField
              label={t('el.serviceArea', 'Service area')}
              hint={t('el.serviceAreaHint', 'Neighbourhoods or cities you cover')}
              error={fe.serviceArea?.message}
            >
              {(a) => <Input {...a} {...register('serviceArea')} />}
            </FormField>
          </div>
          <FormField label={t('el.bio', 'About you')} optional error={fe.bio?.message}>
            {(a) => <Textarea {...a} {...register('bio')} rows={6} />}
          </FormField>
          <div>
            <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
              {t('dash.saveChanges', 'Save changes')}
            </Button>
          </div>
        </form>

        <section className="border-t border-line pt-6">
          <h2 className="text-h3">{t('el.portfolio', 'Portfolio')}</h2>
          <p className="text-small text-muted">
            {t('el.portfolioHint', {
              defaultValue: 'Photos of your work. Up to {{n}} images, 5 MB each.',
              n: MAX_PORTFOLIO,
            })}
          </p>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {e.portfolio.map((p) => (
              <li
                key={p.publicId}
                className="group relative aspect-square overflow-hidden rounded-control bg-canvas"
              >
                <img src={cloudinaryThumb(p.url, 240)} alt="" className="size-full object-cover" />
                {delState.isLoading && delState.originalArgs === p.publicId && (
                  <span className="absolute inset-0 flex items-center justify-center bg-ink/45 text-white">
                    <Loader2 size={22} className="animate-spin" aria-hidden />
                  </span>
                )}
                <button
                  type="button"
                  disabled={delState.isLoading && delState.originalArgs === p.publicId}
                  aria-label={t('el.deletePhoto', 'Delete photo')}
                  className="absolute top-1 right-1 rounded bg-ink/70 p-1 text-white opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus:opacity-100"
                  onClick={() =>
                    void delPortfolio(p.publicId)
                      .unwrap()
                      .catch((err: unknown) => toast(errorMessage(err), 'danger'))
                  }
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
            {e.portfolio.length < MAX_PORTFOLIO && (
              <li>
                <button
                  type="button"
                  disabled={portPct !== null}
                  onClick={() => portIn.current?.click()}
                  className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-control border border-dashed border-line text-small text-muted hover:border-ink hover:text-ink disabled:cursor-wait"
                >
                  {portPct !== null ? (
                    <>
                      <Loader2 size={20} strokeWidth={1.75} className="animate-spin text-volt-ink" aria-hidden />
                      <span>{portPct < 100 ? `${portPct}%` : t('pf.savingCloud', 'Saving…')}</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus size={20} strokeWidth={1.75} />
                      <span>{t('el.addPhotos', 'Add photos')}</span>
                    </>
                  )}
                </button>
              </li>
            )}
          </ul>
          <input
            ref={portIn}
            type="file"
            hidden
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(ev) => {
              const files = [...(ev.target.files ?? [])];
              ev.target.value = '';
              if (files.length > MAX_PORTFOLIO - e.portfolio.length)
                return toast(
                  t('el.tooMany', {
                    defaultValue: 'You can have up to {{n}} portfolio photos.',
                    n: MAX_PORTFOLIO,
                  }),
                  'danger',
                );
              if (files.length) void send('/electrician/me/portfolio', 'images', files, setPortPct);
            }}
          />
        </section>
      </div>
    </>
  );
}
