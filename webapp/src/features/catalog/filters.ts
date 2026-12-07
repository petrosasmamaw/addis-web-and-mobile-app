import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { Condition, Sort } from '@/lib/types';

/** The listing filters. The URL is the only source of truth, so reload and Back both restore them. */
export interface CatalogFilters {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  brand?: string;
  condition?: Condition;
  inStock?: boolean;
  city?: string;
  sort?: Sort;
  page: number;
}

const CONDITIONS = ['new', 'used', 'refurbished'];
const SORTS = ['newest', 'price_asc', 'price_desc', 'popular'];
const num = (v: string | null) =>
  v !== null && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined;

export function parseFilters(sp: URLSearchParams): CatalogFilters {
  const condition = sp.get('condition');
  const sort = sp.get('sort');
  return {
    q: sp.get('q') || undefined,
    category: sp.get('category') || undefined,
    minPrice: num(sp.get('minPrice')),
    maxPrice: num(sp.get('maxPrice')),
    brand: sp.get('brand') || undefined,
    condition: condition && CONDITIONS.includes(condition) ? (condition as Condition) : undefined,
    inStock: sp.get('inStock') === 'true' || undefined,
    city: sp.get('city') || undefined,
    sort: sort && SORTS.includes(sort) ? (sort as Sort) : undefined,
    page: Math.max(1, Math.floor(num(sp.get('page')) ?? 1)),
  };
}

export function useCatalogFilters() {
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => parseFilters(sp), [sp]);

  /** Every change is a new history entry; changing a filter resets the page. */
  const update = useCallback(
    (patch: Partial<CatalogFilters>) => {
      setSp((prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '' || v === false) next.delete(k);
          else next.set(k, String(v));
        }
        if (!('page' in patch)) next.delete('page');
        if (next.get('page') === '1') next.delete('page');
        return next;
      });
    },
    [setSp],
  );
  const clear = useCallback(() => setSp(filters.q ? { q: filters.q } : {}), [setSp, filters.q]);
  return { filters, update, clear };
}
