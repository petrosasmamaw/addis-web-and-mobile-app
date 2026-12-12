import { env } from '@/lib/env';
import type { Session } from '@/lib/types';

/** Must match backend `guardWebRefresh` and `auth/controller` mobile check. */
export const WEB_CLIENT_HEADER = 'electro-market-web';

let inflight: Promise<Session | null> | null = null;

/** One shared refresh for app boot and RTK 401 recovery (avoids double rotation). */
export function refreshSessionOnce(): Promise<Session | null> {
  inflight ??= (async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const r = await fetch(`${env.apiUrl}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Client': WEB_CLIENT_HEADER,
        },
        body: '{}',
        signal: ctrl.signal,
      });
      if (!r.ok) return null;
      return ((await r.json()) as { data: Session }).data;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Wait for an in-flight boot/refresh before other authenticated calls. */
export function awaitRefreshInFlight(): Promise<void> {
  return inflight ? inflight.then(() => undefined) : Promise.resolve();
}