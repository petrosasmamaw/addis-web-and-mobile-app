import { env } from './env';

export interface UploadError {
  status: number;
  data: unknown;
}

/**
 * Multipart upload with progress (fetch has no upload progress). Resolves to the unwrapped `data`.
 * `getToken` is read at send time so a token refreshed meanwhile is used.
 */
export function uploadFiles<T>(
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
    xhr.open('POST', env.apiUrl + path);
    xhr.withCredentials = true;
    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: unknown = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve((body as { data: T }).data);
      else reject({ status: xhr.status, data: body } satisfies UploadError);
    };
    xhr.onerror = () => reject({ status: 'FETCH_ERROR', error: 'Network error' });
    xhr.send(fd);
  });
}
