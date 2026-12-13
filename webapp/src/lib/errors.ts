import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';

interface Envelope {
  error?: { code?: string; message?: string; details?: { field: string; message: string }[] };
}

/** Turns an RTK Query error (contract envelope or network failure) into one readable message. */
export function errorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!err || typeof err !== 'object') return fallback;
  const e = err as { status?: unknown; data?: Envelope; error?: string };
  if (e.status === 'FETCH_ERROR') {
    if (e.error === 'Upload timed out' || e.error === 'Upload cancelled') return e.error;
    return 'Cannot reach the server. Check your connection.';
  }
  return e.data?.error?.message ?? fallback;
}

export function errorCode(err: unknown): string | undefined {
  return (err as { data?: Envelope } | undefined)?.data?.error?.code;
}

/** Puts contract field errors onto react-hook-form fields; returns the message for the form banner. */
export function applyFieldErrors<T extends FieldValues>(
  err: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
) {
  const details = (err as { data?: Envelope } | undefined)?.data?.error?.details ?? [];
  let placed = 0;
  for (const d of details) {
    if (fields.includes(d.field)) {
      setError(d.field as Path<T>, { type: 'server', message: d.message });
      placed++;
    }
  }
  return placed && placed === details.length ? null : errorMessage(err);
}
