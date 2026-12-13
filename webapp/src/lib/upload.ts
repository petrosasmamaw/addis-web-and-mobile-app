import { store } from '@/app/store';
import { loggedOut, sessionSet } from '@/features/auth/slice';
import {
  awaitRefreshInFlight,
  refreshSessionOnce,
  WEB_CLIENT_HEADER,
} from '@/features/auth/sessionRefresh';
import { env, resolveApiBaseUrl } from './env';

export interface UploadError {
  status: number | 'FETCH_ERROR';
  data?: unknown;
  error?: string;
}

function apiUrl(path: string) {
  const base = resolveApiBaseUrl(env.apiUrl);
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}

function xhrUpload<T>(
  path: string,
  field: string,
  files: File[],
  getToken: () => string | null,
  onProgress?: (pct: number) => void,
  fields?: Record<string, string>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const fd = new FormData();
    Object.entries(fields ?? {}).forEach(([k, v]) => fd.append(k, v));
    files.forEach((f) => fd.append(field, f));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl(path));
    xhr.withCredentials = true;
    xhr.timeout = 120_000;
    xhr.setRequestHeader('X-Client', WEB_CLIENT_HEADER);
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && e.total > 0 && onProgress?.(Math.min(100, Math.round((e.loaded / e.total) * 100)));
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        const data = (body as { data?: T })?.data;
        if (data === undefined) {
          reject({ status: xhr.status, data: body } satisfies UploadError);
          return;
        }
        resolve(data);
        return;
      }
      reject({ status: xhr.status, data: body } satisfies UploadError);
    };
    xhr.onerror = () => reject({ status: 'FETCH_ERROR', error: 'Network error' } satisfies UploadError);
    xhr.ontimeout = () =>
      reject({ status: 'FETCH_ERROR', error: 'Upload timed out' } satisfies UploadError);
    xhr.onabort = () =>
      reject({ status: 'FETCH_ERROR', error: 'Upload cancelled' } satisfies UploadError);
    xhr.send(fd);
  });
}

/**
 * Multipart upload with progress (fetch has no upload progress). Resolves to the unwrapped `data`.
 * Waits for any in-flight refresh and retries once after refresh on 401, same as RTK base query.
 */
export async function uploadFiles<T>(
  path: string,
  field: string,
  files: File[],
  getToken: () => string | null,
  onProgress?: (pct: number) => void,
  fields?: Record<string, string>,
): Promise<T> {
  await awaitRefreshInFlight();
  try {
    return await xhrUpload<T>(path, field, files, getToken, onProgress, fields);
  } catch (err) {
    const e = err as UploadError;
    if (e.status === 401) {
      const hadToken = Boolean(getToken());
      const session = await refreshSessionOnce();
      if (session) {
        store.dispatch(sessionSet(session));
        return xhrUpload<T>(
          path,
          field,
          files,
          () => session.accessToken,
          onProgress,
          fields,
        );
      }
      if (hadToken) store.dispatch(loggedOut());
    }
    throw err;
  }
}