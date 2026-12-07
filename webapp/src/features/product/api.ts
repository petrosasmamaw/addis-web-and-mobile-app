import { api } from '@/lib/api';
import type { Contact, ProductCard, ProductDetail } from '@/lib/types';

export type ContactTarget =
  | { kind: 'products'; id: string }
  | { kind: 'shops'; id: string }
  | { kind: 'electricians'; id: string };

export const productApi = api.injectEndpoints({
  endpoints: (b) => ({
    product: b.query<ProductDetail, string>({
      query: (idOrSlug) => `/products/${idOrSlug}`,
      providesTags: (r) => (r ? [{ type: 'Product', id: r.id }] : []),
    }),
    related: b.query<{ fromShop: ProductCard[]; similar: ProductCard[] }, string>({
      query: (id) => `/products/${id}/related`,
    }),
    revealContact: b.mutation<Contact, ContactTarget>({
      query: ({ kind, id }) => ({ url: `/${kind}/${id}/contact`, method: 'POST' }),
    }),
    /** Loaded with the page (not counted) so "Show contact" opens instantly. */
    prefetchContact: b.query<Contact, ContactTarget>({
      query: ({ kind, id }) => ({ url: `/${kind}/${id}/contact?prefetch=1`, method: 'POST' }),
      keepUnusedDataFor: 600,
    }),
    /** Records a "Show contact" click for the owner's stats. */
    contactClick: b.mutation<unknown, ContactTarget>({
      query: ({ kind, id }) => ({ url: `/${kind}/${id}/contact/click`, method: 'POST' }),
    }),
  }),
});

export const {
  useProductQuery,
  useRelatedQuery,
  useRevealContactMutation,
  usePrefetchContactQuery,
  useContactClickMutation,
} = productApi;
