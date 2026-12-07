import { api } from '@/lib/api';
import type { SearchResult } from '@/lib/types';

const searchApi = api.injectEndpoints({
  endpoints: (b) => ({
    search: b.query<SearchResult, string>({
      query: (q) => ({ url: '/search', params: { q } }),
      keepUnusedDataFor: 30,
    }),
  }),
});

export const { useSearchQuery } = searchApi;
