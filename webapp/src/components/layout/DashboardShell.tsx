import type { ReactNode } from 'react';
import { NavLink } from 'react-router';
import { cn } from '@/components/ui';
import { Logo } from './PublicShell';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

/**
 * Sidebar shell for the shop/electrician dashboard and (with `dark`) the super admin.
 * Phase 5 fills the pages; this phase only provides the frame.
 */
export function DashboardShell({
  appName,
  nav,
  account,
  banner,
  dark,
  tabBar,
  children,
}: {
  appName: string;
  nav: NavItem[];
  account: ReactNode;
  banner?: ReactNode;
  dark?: boolean;
  tabBar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex min-h-dvh bg-canvas md:pb-0', tabBar ? 'pb-[66px]' : undefined)}>
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r px-3 py-5 md:flex',
          dark ? 'border-ink navy-gradient' : 'border-line bg-surface',
        )}
      >
        <div className="px-2">
          <Logo appName={appName} inverted={dark} />
        </div>
        <nav className="mt-6 flex flex-col gap-0.5">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  'flex h-10 items-center gap-2.5 rounded-control px-3 text-body font-semibold transition-colors duration-150',
                  dark
                    ? isActive
                      ? 'bg-white/10 text-accent'
                      : 'text-white/70 hover:bg-white/5 hover:text-white'
                    : isActive
                      ? 'bg-volt-tint text-volt-ink'
                      : 'text-ink-soft hover:bg-canvas hover:text-ink',
                )
              }
            >
              {n.icon}
              {n.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur md:justify-end md:px-8">
          <span className="md:hidden">
            <Logo appName={appName} />
          </span>
          {account}
        </header>
        <nav className="flex gap-2 overflow-x-auto border-b border-line bg-canvas px-4 py-2.5 [scrollbar-width:none] md:hidden">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  'flex h-8 items-center rounded-full border px-3 text-small font-semibold whitespace-nowrap',
                  isActive
                    ? 'border-volt-ink bg-volt-ink text-white'
                    : 'border-line bg-surface text-ink-soft',
                )
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        {banner}
        <main id="main" className="flex-1 px-4 py-6 md:px-8 md:py-8">
          {children}
        </main>
      </div>
      {tabBar}
    </div>
  );
}
