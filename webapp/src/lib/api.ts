import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { createApi, fetchBaseQuery, retry } from '@reduxjs/toolkit/query/react';
import { loggedOut, sessionSet } from '@/features/auth/slice';
import { env } from './env';
import type { Paged, Session } from './types';

interface AuthState {
  auth: { accessToken: string | null };
}

const rawBase = fetchBaseQuery({
  baseUrl: env.apiUrl,
  credentials: 'include',
  /** Arrays become repeated keys (`skill=a&skill=b`), as the API expects. */
  paramsSerializer: (params: Record<string, unknown>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params))
      for (const x of Array.isArray(v) ? v : [v]) sp.append(k, String(x));
    return sp.toString();
  },
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as AuthState).auth.accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

/** Unwraps `{ success, data, meta }`: list endpoints become `{ items, meta }`, others just `data`. */
const unwrap: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extra,
) => {
  const res = await rawBase(args, api, extra);
  if (res.error || !res.data) return res;
  const body = res.data as { data: unknown; meta?: unknown };
  return { ...res, data: body.meta ? { items: body.data, meta: body.meta } : body.data };
};

/** One refresh call shared by every request that got a 401 at the same time. */
let refreshing: Promise<Session | null> | null = null;

export function refreshSession(
  api: Parameters<BaseQueryFn>[1],
  extra: object,
): Promise<Session | null> {
  refreshing ??= (async () => {
    const res = await unwrap({ url: '/auth/refresh', method: 'POST', body: {} }, api, extra);
    return res.error ? null : (res.data as Session);
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

const isAuthCall = (args: string | FetchArgs) => {
  const url = typeof args === 'string' ? args : args.url;
  return (
    url.startsWith('/auth/refresh') ||
    url.startsWith('/auth/login') ||
    url.startsWith('/auth/register')
  );
};

const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extra,
) => {
  if (refreshing && !isAuthCall(args)) await refreshing;
  let res = await unwrap(args, api, extra);
  const hadToken = Boolean((api.getState() as AuthState).auth.accessToken);
  if (res.error?.status === 401 && hadToken && !isAuthCall(args)) {
    const session = await refreshSession(api, extra as object);
    if (session) {
      api.dispatch(sessionSet(session));
      res = await unwrap(args, api, extra);
    } else {
      api.dispatch(loggedOut());
    }
  }
  return res;
};

const baseQueryWithRetry = retry(baseQuery, {
  maxRetries: 2,
  retryCondition: (error, _args, { attempt }) => {
    if (attempt > 2) return false;
    const status = error.status;
    return status === 'FETCH_ERROR' || status === 500 || status === 503;
  },
});

/** Single RTK Query API. Features add endpoints with `api.injectEndpoints` in their own api.ts. */
export const api = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithRetry,
  tagTypes: [
    'Me',
    'Product',
    'Shop',
    'Electrician',
    'Favorite',
    'Category',
    'Skill',
    'OwnProduct',
    'MyShop',
    'MyElectrician',
    'Admin',
    'Billing',
  ],
  endpoints: () => ({}),
});

export type { Paged };

/** Drops undefined/empty values so they never reach the query string. */
export function cleanParams(o: object): Record<string, string | number | boolean | string[]> {
  return Object.fromEntries(
    Object.entries(o).filter(
      ([, v]) => v !== undefined && v !== '' && v !== null && !(Array.isArray(v) && !v.length),
    ),
  );
}
