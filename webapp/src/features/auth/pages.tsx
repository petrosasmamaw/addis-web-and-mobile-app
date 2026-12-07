import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeftRight,
  Bookmark,
  Cable,
  HardHat,
  Lightbulb,
  Heart,
  MonitorSmartphone,
  ShoppingBag,
  Tags,
  LockKeyhole,
  PhoneCall,
  SolarPanel,
  Store,
  UserRound,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { Button, ChoiceTiles, FormField, Input, PasswordInput, Textarea } from '@/components/ui';
import { Logo } from '@/components/layout/PublicShell';
import { env } from '@/lib/env';
import { applyFieldErrors } from '@/lib/errors';
import { useDocumentMeta } from '@/lib/format';
import { useLoginMutation, useRegisterMutation, type RegisterRole } from './api';

/** "0911 22 33 44" / "911223344" / "+251911223344" → "+251911223344". */
export function toE164(raw: string) {
  const d = raw.replace(/\D/g, '').replace(/^251/, '').replace(/^0/, '');
  return `+251${d}`;
}
/**
 * Cleans what is typed or pasted after the fixed "+251": drops a leading +251/251 and 0,
 * keeps digits only (max 9) and must start with 9 or 7. Null means the edit is refused.
 */
export function cleanPhoneInput(raw: string): string | null {
  let d = raw.replace(/[^0-9]/g, '');
  if (d.startsWith('251') && d.length > 9) d = d.slice(3);
  d = d.replace(/^0+/, '');
  if (d && !/^[79]/.test(d)) return null;
  return d.slice(0, 9);
}

/** register('phone') with the input cleaned on every change (deleting is always allowed). */
function phoneInput(r: UseFormRegisterReturn) {
  return {
    ...r,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const el = e.target;
      const prev = el.dataset.prev ?? '';
      const d = cleanPhoneInput(el.value);
      el.value = d ?? (el.value.length < prev.length ? el.value : prev);
      el.dataset.prev = el.value;
      return r.onChange(e);
    },
  };
}

const phoneSchema = z
  .string()
  .trim()
  .refine(
    (v) => /^[79]\d{8}$/.test(v.replace(/\D/g, '').replace(/^251/, '').replace(/^0/, '')),
    'Enter a valid Ethiopian phone number, e.g. 911 22 33 44',
  );

/** Soft brand-coloured blobs drifting slowly behind the auth pages. */
function Blobs() {
  const blob =
    'absolute rounded-full blur-3xl motion-safe:animate-[blob-drift_18s_ease-in-out_infinite]';
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden bg-canvas">
      <span
        className={`${blob} -top-[10%] -left-[15%] size-[70vw] max-w-[640px] bg-volt/55`}
        style={{ maxHeight: 640 }}
      />
      <span
        className={`${blob} top-[18%] -right-[18%] size-[60vw] max-w-[560px] bg-accent/60 [animation-delay:-5s]`}
        style={{ maxHeight: 560 }}
      />
      <span
        className={`${blob} bottom-[-15%] left-[5%] size-[75vw] max-w-[700px] bg-volt-ink/20 [animation-delay:-9s]`}
        style={{ maxHeight: 700 }}
      />
      <span
        className={`${blob} -right-[10%] -bottom-[20%] size-[60vw] max-w-[560px] bg-volt/40 [animation-delay:-13s]`}
        style={{ maxHeight: 560 }}
      />
    </div>
  );
}

/**
 * The animated brand panel shared by every login and register page (and the app's auth screens):
 * drifting glacier/lemon shapes, product icons bobbing in turn and the three reasons to use the app.
 * `bare` drops the card look, for the navy desktop side panel.
 */
function AuthShowcase({ bare = false, saved = false }: { bare?: boolean; saved?: boolean }) {
  const { t } = useTranslation();
  // Login opened from Saved talks about saving items instead of the general pitch.
  const icons = saved
    ? [Heart, Bookmark, ShoppingBag, ArrowLeftRight]
    : [Zap, Lightbulb, Cable, SolarPanel];
  const points = (
    saved
      ? [
          [Heart, t('auth.savedWhy1', 'Save items with one tap')],
          [MonitorSmartphone, t('auth.savedWhy2', 'Find them again on any device')],
          [Tags, t('auth.savedWhy3', 'Compare prices before you call')],
        ]
      : [
          [Store, t('auth.whyShops', 'Verified local shops')],
          [HardHat, t('auth.whyElectricians', 'Trusted electricians')],
          [PhoneCall, t('auth.whyContact', 'Call or Telegram directly')],
        ]
  ) as [LucideIcon, string][];
  return (
    <section
      aria-label={t('auth.whyTitle', 'Why use it')}
      className={
        bare
          ? 'relative'
          : 'relative overflow-hidden rounded-[24px] navy-gradient p-5 text-white shadow-[0_10px_24px_rgb(16_29_73/0.18)]'
      }
    >
      {!bare && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute -top-12 -right-10 size-36 rounded-full bg-volt/15 motion-safe:animate-[shape-float_6s_ease-in-out_infinite]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-10 -left-8 size-28 rounded-full bg-accent/10 motion-safe:animate-[shape-float_7s_ease-in-out_infinite_reverse]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute right-8 bottom-6 size-3.5 rounded-full bg-accent/50 motion-safe:animate-[shape-float_3s_ease-in-out_infinite]"
          />
        </>
      )}
      <div className="relative">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-accent uppercase">
          {saved
            ? t('auth.savedEyebrow', 'Your saved list')
            : t('auth.whyEyebrow', 'Everything electrical')}
        </p>
        <p className="mt-1.5 text-[1.15rem] leading-snug font-extrabold text-white">
          {saved
            ? t('auth.savedHeadline', 'Keep the items you like, ready when you need them.')
            : t('auth.whyHeadline', 'Supplies and skilled hands, in one place.')}
        </p>
        <div className="mt-4 flex gap-2.5">
          {icons.map((Icon, i) => (
            <span
              key={i}
              aria-hidden
              className="flex size-[46px] items-center justify-center rounded-[14px] bg-white/10 ring-1 ring-white/15 motion-safe:animate-[icon-bob_3s_ease-in-out_infinite]"
              style={{ animationDelay: `${i * 0.3}s` }}
            >
              <Icon size={22} className={i % 2 === 0 ? 'text-accent' : 'text-volt'} />
            </span>
          ))}
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {points.map(([Icon, text]) => (
            <li key={text} className="flex items-center gap-2.5 text-[0.9rem] font-semibold">
              <span className="flex size-7 items-center justify-center rounded-full bg-accent text-ink">
                <Icon size={15} aria-hidden />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function AuthFrame({
  title,
  sub,
  icon: Icon = LockKeyhole,
  saved = false,
  children,
  foot,
}: {
  title: string;
  sub?: string;
  icon?: typeof LockKeyhole;
  saved?: boolean;
  children: React.ReactNode;
  foot: React.ReactNode;
}) {
  return (
    <main id="main" className="relative flex min-h-dvh items-stretch">
      <Blobs />
      {/* Desktop: navy brand panel on the left. */}
      <aside className="relative hidden w-[42%] max-w-[560px] flex-col justify-between overflow-hidden navy-gradient p-12 lg:flex">
        <Zap
          aria-hidden
          strokeWidth={1.25}
          className="pointer-events-none absolute -right-16 -bottom-16 size-[420px] text-volt/15"
        />
        <Logo appName={env.appName} inverted />
        <div className="relative max-w-sm">
          <AuthShowcase bare saved={saved} />
        </div>
        <p className="relative text-small text-white/50">
          © {new Date().getFullYear()} {env.appName}
        </p>
      </aside>
      <div className="relative flex flex-1 flex-col items-center pb-6 sm:px-4 sm:py-12">
        {/* Phone: navy hero like the app; from sm up it turns into the plain centered header. */}
        <div className="w-full rounded-b-[28px] navy-gradient px-5 pt-5 pb-16 text-white sm:max-w-[420px] sm:rounded-none sm:bg-none sm:p-0 sm:text-center sm:text-ink">
          <div className="sm:hidden">
            <Logo appName={env.appName} inverted />
          </div>
          <div className="hidden lg:hidden sm:block">
            <Logo appName={env.appName} />
          </div>
          <div className="mt-6 flex items-center gap-4 sm:mt-0 sm:flex-col sm:gap-0 sm:pt-6">
            <span className="flex size-[54px] shrink-0 items-center justify-center rounded-[16px] bg-white/10 text-accent ring-1 ring-white/15 sm:size-16 sm:rounded-[20px] sm:bg-ink sm:shadow-[0_8px_18px_rgb(16_29_73/0.25)] sm:ring-0">
              <Icon size={28} strokeWidth={2} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-[0.12em] text-accent uppercase sm:hidden">
                {env.appName}
              </p>
              <h1 className="text-[1.45rem] leading-tight font-extrabold text-white sm:mt-4 sm:text-[1.5rem] sm:text-ink">
                {title}
              </h1>
              {sub && (
                <p className="mt-1 text-small text-white/70 sm:mt-1.5 sm:text-ink-soft">{sub}</p>
              )}
            </div>
          </div>
        </div>
        <div className="w-full max-w-[420px] px-4 sm:my-auto sm:px-0">
          <div className="-mt-10 rounded-[24px] border border-line bg-surface p-5 shadow-[0_12px_30px_rgb(16_29_73/0.10)] sm:mt-6 sm:bg-surface/95 sm:p-7">
            {children}
          </div>
          <p className="mt-5 text-center text-small text-ink-soft">{foot}</p>
          <div className="mt-6 lg:hidden">
            <AuthShowcase saved={saved} />
          </div>
        </div>
      </div>
    </main>
  );
}

function Banner({ msg }: { msg: string | null }) {
  return msg ? (
    <p
      role="alert"
      className="mb-4 rounded-control bg-danger-tint px-3 py-2 text-small text-danger"
    >
      {msg}
    </p>
  ) : null;
}

const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, 'Enter your password'),
});
type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('auth.loginTitle'));
  const [sp] = useSearchParams();
  const [login] = useLoginMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: '', password: '' },
  });
  const next = sp.get('next');
  // Coming from Saved: explain that saving items needs an account.
  const forSaved = !!next && (next.split(/[?#]/)[0] ?? '').replace(/[/]+$/, '') === '/favorites';

  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      await login({ phone: toE164(v.phone), password: v.password }).unwrap();
    } catch (e) {
      setBanner(applyFieldErrors(e, setError, ['phone', 'password']));
    }
  });

  return (
    <AuthFrame
      title={forSaved ? t('auth.savedTitle', 'Log in to save items') : t('auth.loginTitle')}
      sub={
        forSaved
          ? t(
              'auth.savedSub',
              'To save items, log in first. Your saved items stay on your account.',
            )
          : t('auth.loginSub')
      }
      icon={forSaved ? Heart : LockKeyhole}
      saved={forSaved}
      foot={
        <>
          {t('auth.noAccount')}{' '}
          <Link
            to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-bold text-volt-ink hover:underline"
          >
            {t('auth.register')}
          </Link>
        </>
      }
    >
      <Banner msg={banner} />
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
        <FormField label={t('auth.phone')} error={formState.errors.phone?.message}>
          {(a) => (
            <Input
              {...a}
              {...phoneInput(register('phone'))}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              prefix="+251"
              placeholder="911 22 33 44"
            />
          )}
        </FormField>
        <FormField label={t('auth.password')} error={formState.errors.password?.message}>
          {(a) => (
            <PasswordInput {...a} {...register('password')} autoComplete="current-password" />
          )}
        </FormField>
        <Button type="submit" size="lg" className="mt-2 w-full" loading={formState.isSubmitting}>
          {t('auth.login')}
        </Button>
      </form>
    </AuthFrame>
  );
}

const pw = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), 'Include at least one letter and one digit');
const registerSchema = z
  .object({
    role: z.enum(['customer', 'shop', 'electrician']),
    fullName: z.string().trim().min(2, 'Enter your full name').max(100),
    phone: phoneSchema,
    password: pw,
    email: z.union([z.literal(''), z.email('Enter a valid email')]),
    shopName: z.string().trim().max(100),
    city: z.string().trim().max(60),
    description: z.string().trim().max(1000),
  })
  .superRefine((v, ctx) => {
    if (v.role === 'shop' && v.shopName.length < 2)
      ctx.addIssue({ code: 'custom', path: ['shopName'], message: 'Enter your shop name' });
    if (v.role === 'shop' && v.city.length < 2)
      ctx.addIssue({ code: 'custom', path: ['city'], message: 'Enter your city' });
  });
type RegisterValues = z.infer<typeof registerSchema>;
const ROLES: RegisterRole[] = ['customer', 'shop', 'electrician'];
const ROLE_ICONS = { customer: UserRound, shop: Store, electrician: HardHat } as const;

export function RegisterPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('auth.registerTitle'));
  const [sp, setSp] = useSearchParams();
  const [registerUser] = useRegisterMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const initialRole = ROLES.find((r) => r === sp.get('role')) ?? 'customer';
  const { register, handleSubmit, setError, formState, watch, setValue } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: initialRole,
      fullName: '',
      phone: '',
      password: '',
      email: '',
      shopName: '',
      city: '',
      description: '',
    },
  });
  const role = watch('role');
  const next = sp.get('next');
  const fe = formState.errors;

  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    const body = {
      fullName: v.fullName,
      phone: toE164(v.phone),
      password: v.password,
      ...(v.email ? { email: v.email } : {}),
      ...(v.role === 'shop'
        ? {
            shopName: v.shopName,
            city: v.city,
            ...(v.description ? { description: v.description } : {}),
          }
        : {}),
      ...(v.role === 'electrician' && v.city ? { city: v.city } : {}),
    };
    try {
      await registerUser({ role: v.role, body }).unwrap();
    } catch (e) {
      setBanner(
        applyFieldErrors(e, setError, [
          'fullName',
          'phone',
          'password',
          'email',
          'shopName',
          'city',
          'description',
        ]),
      );
    }
  });

  return (
    <AuthFrame
      title={t('auth.registerTitle')}
      foot={
        <>
          {t('auth.haveAccount')}{' '}
          <Link
            to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}
            className="font-bold text-volt-ink hover:underline"
          >
            {t('auth.login')}
          </Link>
        </>
      }
    >
      <ChoiceTiles
        label={t('auth.accountType')}
        value={role}
        onChange={(r) => {
          setValue('role', r);
          setSp(
            (p) => {
              const n = new URLSearchParams(p);
              n.set('role', r);
              return n;
            },
            { replace: true },
          );
        }}
        options={ROLES.map((r) => ({ value: r, label: t(`auth.role.${r}`), icon: ROLE_ICONS[r] }))}
      />
      <p className="mt-2 mb-5 text-small text-muted">{t(`auth.roleHint.${role}`)}</p>
      <Banner msg={banner} />
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
        <FormField label={t('auth.fullName')} error={fe.fullName?.message}>
          {(a) => <Input {...a} {...register('fullName')} autoComplete="name" />}
        </FormField>
        <FormField label={t('auth.phone')} error={fe.phone?.message}>
          {(a) => (
            <Input
              {...a}
              {...phoneInput(register('phone'))}
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              prefix="+251"
              placeholder="911 22 33 44"
            />
          )}
        </FormField>
        {role === 'shop' && (
          <FormField label={t('auth.shopName')} error={fe.shopName?.message}>
            {(a) => <Input {...a} {...register('shopName')} autoComplete="organization" />}
          </FormField>
        )}
        {role !== 'customer' && (
          <FormField
            label={t('auth.city')}
            error={fe.city?.message}
            optional={role === 'electrician'}
          >
            {(a) => (
              <Input
                {...a}
                {...register('city')}
                autoComplete="address-level2"
                placeholder="Addis Ababa"
              />
            )}
          </FormField>
        )}
        {role === 'shop' && (
          <FormField label={t('auth.shopDescription')} error={fe.description?.message} optional>
            {(a) => <Textarea {...a} {...register('description')} rows={3} />}
          </FormField>
        )}
        <FormField label={t('auth.email')} error={fe.email?.message} optional>
          {(a) => <Input {...a} {...register('email')} type="email" autoComplete="email" />}
        </FormField>
        <FormField
          label={t('auth.password')}
          hint={t('auth.passwordHint')}
          error={fe.password?.message}
        >
          {(a) => <PasswordInput {...a} {...register('password')} autoComplete="new-password" />}
        </FormField>
        <Button type="submit" size="lg" className="mt-2 w-full" loading={formState.isSubmitting}>
          {t('auth.createAccount')}
        </Button>
      </form>
    </AuthFrame>
  );
}
