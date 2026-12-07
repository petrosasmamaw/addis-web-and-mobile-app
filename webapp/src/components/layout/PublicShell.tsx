import { Heart, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { BrandLogo, cn } from '@/components/ui';

export interface PublicShellProps {
  appName: string;
  search: ReactNode;
  account: ReactNode;
  /** Smaller account control for the phone header. */
  mobileAccount?: ReactNode;
  categories: { slug: string; name: string }[];
  activeCategory?: string;
  /** Bottom tab bar shown on phones (and the same links as the desktop top nav). */
  tabs: TabItem[];
  labels: {
    electricians: string;
    favorites: string;
    skip: string;
    filters: string;
    footer: {
      browse: string;
      join: string;
      about: string;
      tagline: string;
      sellLink: string;
      workLink: string;
      allProducts: string;
      electricians: string;
    };
  };
  children: ReactNode;
}

export interface TabItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Extra paths that also light this tab up. */
  match?: (path: string) => boolean;
}

export function Logo({ appName, inverted }: { appName: string; inverted?: boolean }) {
  return <BrandLogo appName={appName} inverted={inverted} />;
}

export const pageX = 'mx-auto w-full max-w-(--container-page) px-4 md:px-6 lg:px-8';

/** Phone-only bottom navigation, styled like the mobile app (icon, label, underline). */
export function MobileTabBar({ tabs }: { tabs: TabItem[] }) {
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="flex h-[66px] items-stretch">
        {tabs.map((tab) => {
          const on = tab.match
            ? tab.match(pathname)
            : tab.end
              ? pathname === tab.to
              : pathname.startsWith(tab.to.split('?')[0] ?? tab.to);
          const Icon = tab.icon;
          return (
            <li key={tab.label} className="flex-1">
              <Link
                to={tab.to}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'flex h-full flex-col items-center justify-center gap-[3px]',
                  on ? 'text-volt-ink' : 'text-muted',
                )}
              >
                <Icon size={24} strokeWidth={on ? 2.4 : 1.9} aria-hidden />
                <span
                  className={cn(
                    'text-[11px] leading-none',
                    on ? 'font-extrabold' : 'font-semibold',
                  )}
                >
                  {tab.label}
                </span>
                <span
                  className={cn(
                    'mt-[2px] h-[3px] rounded-full bg-volt-ink transition-all duration-200',
                    on ? 'w-[26px]' : 'w-0',
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** White search card (search field + filter button), as on the app's main tabs. */
export function SearchCard({ search, filtersLabel }: { search: ReactNode; filtersLabel: string }) {
  return (
    <div className="flex items-center gap-2 rounded-panel border border-line bg-surface p-2 shadow-card">
      <div className="min-w-0 flex-1">{search}</div>
      <Link
        to="/products"
        aria-label={filtersLabel}
        title={filtersLabel}
        className="flex size-[42px] shrink-0 items-center justify-center rounded-[12px] bg-volt-tint text-volt-ink hover:bg-volt/30"
      >
        <SlidersHorizontal size={20} strokeWidth={2} aria-hidden />
      </Link>
    </div>
  );
}

export function PublicShell({
  appName,
  search,
  account,
  mobileAccount,
  categories,
  activeCategory,
  tabs,
  labels,
  children,
}: PublicShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas pb-[66px] md:pb-0">
      <a
        href="#main"
        className="sr-only z-50 rounded-control bg-ink px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {labels.skip}
      </a>

      {/* Phone header: logo row, then the search card. */}
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur md:hidden">
        <div className="flex items-center gap-2 px-4 pt-3">
          <BrandLogo appName={appName} />
          <div className="ml-auto flex items-center gap-1.5">
            <Link
              to="/favorites"
              aria-label={labels.favorites}
              title={labels.favorites}
              className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-volt-ink"
            >
              <Heart size={19} strokeWidth={2} />
            </Link>
            {mobileAccount ?? account}
          </div>
        </div>
        <div className="px-4 pt-3 pb-3">
          <SearchCard search={search} filtersLabel={labels.filters} />
        </div>
      </header>

      {/* Desktop header: logo, main links, search, actions; category chips below. */}
      <header className="sticky top-0 z-30 hidden border-b border-line bg-surface/95 backdrop-blur md:block">
        <div className={cn(pageX, 'flex h-[72px] items-center gap-6')}>
          <BrandLogo appName={appName} />
          <nav aria-label="Main" className="flex items-center gap-1">
            {tabs.slice(0, 3).map((tab) => (
              <NavLink
                key={tab.label}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  cn(
                    'relative flex h-10 items-center rounded-full px-3.5 text-body font-semibold transition-colors',
                    isActive
                      ? 'bg-volt-tint text-volt-ink'
                      : 'text-ink-soft hover:bg-canvas hover:text-ink',
                  )
                }
              >
                {tab.label}
              </NavLink>
            ))}
          </nav>
          <div className="min-w-0 flex-1">{search}</div>
          <nav className="flex items-center gap-2">
            <Link
              to="/favorites"
              aria-label={labels.favorites}
              title={labels.favorites}
              className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-volt-ink hover:bg-volt-tint"
            >
              <Heart size={19} strokeWidth={2} />
            </Link>
            {account}
          </nav>
        </div>
        {categories.length > 0 && (
          <nav aria-label="Categories" className="border-t border-line bg-canvas">
            <div
              className={cn(
                pageX,
                'flex h-12 items-center gap-2 overflow-x-auto text-small whitespace-nowrap [scrollbar-width:none]',
              )}
            >
              {categories.map((c) => (
                <Link
                  key={c.slug}
                  to={`/products?category=${c.slug}`}
                  className={cn(
                    'rounded-full border px-3 py-1 font-semibold transition-colors',
                    activeCategory === c.slug
                      ? 'border-volt-ink bg-volt-ink text-white'
                      : 'border-line bg-surface text-ink-soft hover:border-volt hover:text-volt-ink',
                  )}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="mt-16 navy-gradient text-white/75">
        <div className={cn(pageX, 'grid gap-8 py-10 text-small sm:grid-cols-3')}>
          <div>
            <BrandLogo appName={appName} inverted />
            <p className="mt-3 max-w-xs">{labels.footer.tagline}</p>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-label font-bold text-accent">{labels.footer.browse}</p>
            <Link to="/products" className="hover:text-white">
              {labels.footer.allProducts}
            </Link>
            <Link to="/electricians" className="hover:text-white">
              {labels.footer.electricians}
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-label font-bold text-accent">{labels.footer.join}</p>
            <Link to="/register?role=shop" className="hover:text-white">
              {labels.footer.sellLink}
            </Link>
            <Link to="/register?role=electrician" className="hover:text-white">
              {labels.footer.workLink}
            </Link>
          </div>
        </div>
        <p className={cn(pageX, 'border-t border-white/10 py-4 text-small text-white/55')}>
          © {new Date().getFullYear()} {appName}. {labels.footer.about}
        </p>
      </footer>

      <MobileTabBar tabs={tabs} />
    </div>
  );
}
