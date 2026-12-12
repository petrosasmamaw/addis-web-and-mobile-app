import {
  BarChart3,
  Boxes,
  FolderTree,
  HardHat,
  Heart,
  House,
  LayoutDashboard,
  LayoutGrid,
  Package,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  UserRound,
  Users,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, ScrollRestoration, useSearchParams } from 'react-router';
import { DashboardShell, type NavItem } from '@/components/layout/DashboardShell';
import { MobileTabBar, PublicShell, type TabItem } from '@/components/layout/PublicShell';
import { Skeleton } from '@/components/ui';
import { AccountMenu } from '@/features/auth/AccountMenu';
import { useAppDispatch } from '@/app/hooks';
import { useAuth, useBootstrapSession } from '@/features/auth/hooks';
import { prefetchHomeCatalog, useCategoriesQuery } from '@/features/catalog/api';
import { BillingBanner, BillingLock, PAY_PATH, useBilling } from '@/features/billing/pages';
import { StatusBanner } from '@/features/dashboard/common';
import { SearchBox } from '@/features/search/SearchBox';
import { env } from '@/lib/env';

function Splash() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-canvas"
    >
      <span className="flex size-20 items-center justify-center rounded-full border-[3px] border-volt-ink bg-surface text-volt-ink animate-[logo-pulse_1.6s_ease-in-out_infinite]">
        <Zap size={40} strokeWidth={2.25} aria-hidden />
      </span>
      <span className="h-1.5 w-40 skeleton rounded-full" />
    </div>
  );
}

/** Root: waits for the session restore before rendering any route. */
export function RootLayout() {
  const ready = useBootstrapSession();
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!ready) return;
    prefetchHomeCatalog(dispatch);
  }, [dispatch, ready]);
  if (!ready) return <Splash />;
  return (
    <>
      <ScrollRestoration />
      <Suspense fallback={<Splash />}>
        <Outlet />
      </Suspense>
    </>
  );
}

/** The five app tabs: Home, Browse, Electricians, Favorites (or Dashboard / Admin), Account. */
export function useAppTabs(): TabItem[] {
  const { t } = useTranslation();
  const { user } = useAuth();
  const role = user?.role;
  const work: TabItem =
    role === 'shop' || role === 'electrician'
      ? {
          to: '/dashboard',
          label: t('account.dashboard'),
          icon: LayoutDashboard,
          match: (p) => p.startsWith('/dashboard') && p !== '/dashboard/account',
        }
      : role === 'super_admin'
        ? {
            to: '/admin',
            label: t('account.admin'),
            icon: LayoutDashboard,
            match: (p) => p.startsWith('/admin') && p !== '/admin/account',
          }
        : { to: '/favorites', label: t('nav.favorites'), icon: Heart };
  const settings =
    role === 'super_admin'
      ? '/admin/account'
      : role === 'shop' || role === 'electrician'
        ? '/dashboard/account'
        : '/account';
  return [
    { to: '/', label: t('nav.home'), icon: House, end: true },
    {
      to: '/products',
      label: t('nav.browse'),
      icon: LayoutGrid,
      match: (p) => p.startsWith('/products') || p.startsWith('/shops'),
    },
    { to: '/electricians', label: t('nav.electricians'), icon: HardHat },
    work,
    {
      to: user ? settings : '/login?next=%2Faccount',
      label: t('nav.account'),
      icon: UserRound,
      match: (p) => p === settings || p === '/login' || p === '/register',
    },
  ];
}

/** Login / register: full-page, with the phone tab bar kept at the bottom. */
export function AuthLayout() {
  const tabs = useAppTabs();
  return (
    <div className="pb-[66px] md:pb-0">
      <Outlet />
      <MobileTabBar tabs={tabs} />
    </div>
  );
}

export function PublicLayout() {
  const { t } = useTranslation();
  const { data: cats = [] } = useCategoriesQuery();
  const [sp] = useSearchParams();
  const tabs = useAppTabs();
  return (
    <PublicShell
      tabs={tabs}
      appName={env.appName}
      search={<SearchBox />}
      account={<AccountMenu />}
      mobileAccount={<AccountMenu compact />}
      categories={cats}
      activeCategory={sp.get('category') ?? undefined}
      labels={{
        electricians: t('nav.electricians'),
        favorites: t('nav.favorites'),
        skip: t('nav.skip'),
        filters: t('filters.title', 'Filters'),
        footer: {
          browse: t('footer.browse'),
          join: t('footer.join'),
          about: t('footer.about'),
          tagline: t('app.tagline'),
          sellLink: t('footer.sell'),
          workLink: t('footer.work'),
          allProducts: t('footer.allProducts'),
          electricians: t('nav.electricians'),
        },
      }}
    >
      <Outlet />
    </PublicShell>
  );
}

const ic = { size: 18, strokeWidth: 1.75 };

/** Page-shaped skeleton shown while a lazy route loads. */
function PaneFallback() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="mx-auto w-full max-w-(--container-page) px-4 py-6 md:px-6 lg:px-8"
    >
      <Skeleton className="h-36 w-full rounded-panel md:h-56" />
      <Skeleton className="mt-6 h-6 w-48" />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div
            key={i}
            className="flex flex-col gap-2.5 rounded-panel border border-line bg-surface p-2"
          >
            <Skeleton className="aspect-square rounded-[12px]" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardLayout() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const tabs = useAppTabs();
  const { bill, locked } = useBilling();
  const pay: NavItem[] = bill
    ? [
        {
          to: PAY_PATH,
          label: locked ? t('bill.payBill', 'Pay bill') : t('bill.nav', 'Payment'),
          icon: <Wallet {...ic} />,
        },
      ]
    : [];
  const account = {
    to: '/dashboard/account',
    label: t('account.title', 'Account settings'),
    icon: <Settings {...ic} />,
  };
  const nav: NavItem[] =
    user?.role === 'electrician'
      ? [
          {
            to: '/dashboard',
            label: t('dash.overview'),
            icon: <LayoutDashboard {...ic} />,
            end: true,
          },
          { to: '/dashboard/profile', label: t('dash.profile'), icon: <UserRound {...ic} /> },
          ...pay,
          account,
        ]
      : [
          {
            to: '/dashboard',
            label: t('dash.overview'),
            icon: <LayoutDashboard {...ic} />,
            end: true,
          },
          { to: '/dashboard/products', label: t('dash.products'), icon: <Boxes {...ic} /> },
          { to: '/dashboard/stats', label: t('dash.stats'), icon: <BarChart3 {...ic} /> },
          { to: '/dashboard/shop', label: t('dash.shopProfile'), icon: <Store {...ic} /> },
          ...pay,
          account,
        ];
  return (
    <DashboardShell
      appName={env.appName}
      nav={nav}
      account={<AccountMenu />}
      banner={
        <>
          <StatusBanner />
          <BillingBanner />
        </>
      }
      dark
      tabBar={<MobileTabBar tabs={tabs} />}
    >
      <Suspense fallback={<PaneFallback />}>
        <BillingLock>
          <Outlet />
        </BillingLock>
      </Suspense>
    </DashboardShell>
  );
}

export function AdminLayout() {
  const { t } = useTranslation();
  const nav: NavItem[] = [
    { to: '/admin', label: t('admin.overview'), icon: <LayoutDashboard {...ic} />, end: true },
    { to: '/admin/shops', label: t('admin.shops', 'Shops'), icon: <Store {...ic} /> },
    {
      to: '/admin/electricians',
      label: t('admin.electricians', 'Electricians'),
      icon: <HardHat {...ic} />,
    },
    { to: '/admin/approvals', label: t('admin.approvals'), icon: <ShieldCheck {...ic} /> },
    { to: '/admin/payments', label: t('admin.payments', 'Payments'), icon: <Wallet {...ic} /> },
    { to: '/admin/products', label: t('admin.products', 'Products'), icon: <Package {...ic} /> },
    { to: '/admin/users', label: t('admin.users', 'Users'), icon: <Users {...ic} /> },
    { to: '/admin/categories', label: t('admin.categories'), icon: <FolderTree {...ic} /> },
    { to: '/admin/skills', label: t('admin.skills'), icon: <Wrench {...ic} /> },
    { to: '/admin/audit', label: t('admin.audit', 'Audit log'), icon: <ScrollText {...ic} /> },
    {
      to: '/admin/account',
      label: t('account.title', 'Account settings'),
      icon: <Settings {...ic} />,
    },
  ];
  return (
    <DashboardShell appName={env.appName} nav={nav} account={<AccountMenu />} dark>
      <Suspense fallback={<PaneFallback />}>
        <Outlet />
      </Suspense>
    </DashboardShell>
  );
}
