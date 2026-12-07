import { useEffect, useState } from 'react';
import { env } from './env';

/** Inserts `w_<n>,f_auto,q_auto` after `/upload/` in a Cloudinary URL; other URLs pass through. */
export function cloudinaryThumb(url: string | null | undefined, width: number): string | undefined {
  if (!url) return undefined;
  return url.includes('/upload/')
    ? url.replace('/upload/', `/upload/w_${width},f_auto,q_auto/`)
    : url;
}

export function formatPrice(value: number, currency = env.currency) {
  return `${currency} ${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

/** "+251911234567" -> "+251 91 123 4567" */
export function formatPhone(phone: string) {
  const m = /^\+251(\d{2})(\d{3})(\d{4})$/.exec(phone);
  return m ? `+251 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

/** Sets the tab title and meta description for the current page. */
export function useDocumentMeta(title: string | undefined, description?: string) {
  useEffect(() => {
    if (!title) return;
    document.title = `${title} · ${env.appName}`;
    if (description)
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute('content', description.slice(0, 160));
  }, [title, description]);
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}
