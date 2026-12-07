import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { safeNext, useAuth } from '@/features/auth/hooks';
import type { Role } from '@/lib/types';
import { NotFoundPage } from './NotFoundPage';

/** Sends guests to /login?next=<this page>. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user)
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children ?? <Outlet />;
}

/** A signed-in user with the wrong role sees a 404, so the page's existence is not revealed. */
export function RequireRole({ roles, children }: { roles: Role[]; children?: ReactNode }) {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user)
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (!roles.includes(user.role)) return <NotFoundPage />;
  return children ?? <Outlet />;
}

/**
 * Login/register: a signed-in user leaves. Shops and electricians go to their dashboard and the
 * admin to /admin (same as the app), unless ?next is a signed-in page; customers go to ?next or home.
 */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [sp] = useSearchParams();
  if (!user) return children;
  const next = sp.get('next');
  const home =
    user.role === 'shop' || user.role === 'electrician'
      ? '/dashboard'
      : user.role === 'super_admin'
        ? '/admin'
        : '/';
  const target = next ? safeNext(next) : null;
  const privateNext =
    target && /^\/(dashboard|admin|account|favorites)(\/|\?|$)/.test(target) ? target : null;
  return <Navigate to={home === '/' ? (target ?? '/') : (privateNext ?? home)} replace />;
}
