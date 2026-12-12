import type { AppDispatch } from '@/app/store';
import { api, cleanParams } from '@/lib/api';
import type { Category, Paged, ProductCard, ShopSummary } from '@/lib/types';
import { electriciansApi } from '../electricians/api';
import type { CatalogFilters } from './filters';

const catalogApi = api.injectEndpoints({
  endpoints: (b) => ({
    categories: b.query<Category[], void>({
      query: () => '/categories',
      providesTags: ['Category'],
      keepUnusedDataFor: 3600,
    }),
    products: b.query<Paged<ProductCard>, Partial<CatalogFilters> & { limit?: number }>({
      query: (f) => ({ url: '/products', params: cleanParams(f) }),
      providesTags: (result) =>
        result?.items
          ? [
              ...result.items.map((p) => ({ type: 'Product' as const, id: p.id })),
              { type: 'Product' as const, id: 'LIST' },
            ]
          : [{ type: 'Product' as const, id: 'LIST' }],
      keepUnusedDataFor: 180,
    }),
    brands: b.query<{ name: string; count: number }[], Partial<CatalogFilters>>({
      query: ({ brand: _b, page: _p, sort: _s, ...f }) => ({
        url: '/products/brands',
        params: cleanParams(f),
      }),
      transformResponse: (r: { name: string; count: number | string }[]) =>
        r.map((x) => ({ name: x.name, count: Number(x.count) })),
    }),
    shop: b.query<ShopSummary, string>({
      query: (slug) => `/shops/${slug}`,
      providesTags: ['Shop'],
    }),
    shopProducts: b.query<Paged<ProductCard>, { slug: string; page: number; sort?: string }>({
      query: ({ slug, ...p }) => ({ url: `/shops/${slug}/products`, params: cleanParams(p) }),
      providesTags: ['Product'],
    }),
  }),
});

export const {
  useCategoriesQuery,
  useProductsQuery,
  useBrandsQuery,
  useShopQuery,
  useShopProductsQuery,
} = catalogApi;

/** Warm stable catalog data right after auth boot (categories + skills). */
export function prefetchHomeCatalog(dispatch: AppDispatch) {
  void dispatch(catalogApi.endpoints.categories.initiate(undefined, { subscribe: false }));
  void dispatch(electriciansApi.endpoints.skills.initiate(undefined, { subscribe: false }));
}
