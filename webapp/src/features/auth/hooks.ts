import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { env } from '@/lib/env';
import type { Session } from '@/lib/types';
import { loggedOut, sessionSet, SESSION_HINT_KEY } from './slice';

export const useAuth = () => useAppSelector((s) => s.auth);

/** Only ever one boot refresh, even under StrictMode's double effects (the refresh token rotates). */
let boot: Promise<Session | null> | null = null;

function hasSessionHint() {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return true;
  }
}

function restore(): Promise<Session | null> {
  if (!boot && !hasSessionHint()) boot = Promise.resolve(null);
  boot ??= (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15_000);
    try {
      const r = await fetch(`${env.apiUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
        signal: ctrl.signal,
      });
      return r.ok ? ((await r.json()) as { data: Session }).data : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();
  return boot;
}

/** Restores the session from the refresh cookie on app load. */
export function useBootstrapSession() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((s) => s.auth.status);
  useEffect(() => {
    void restore().then((s) => dispatch(s ? sessionSet(s) : loggedOut()));
  }, [dispatch]);
  return status === 'ready';
}

/** Where to go after login: `?next=` when it is a local path, otherwise home. */
export function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}
