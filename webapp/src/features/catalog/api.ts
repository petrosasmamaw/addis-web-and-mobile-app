import { api, cleanParams } from '@/lib/api';
import type { Category, Paged, ProductCard, ShopSummary } from '@/lib/types';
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
      providesTags: ['Product'],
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
