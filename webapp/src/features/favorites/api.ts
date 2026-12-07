import { api } from '@/lib/api';
import type { Paged, ProductCard } from '@/lib/types';
import { productApi } from '../product/api';

interface ToggleArg {
  productId: string;
  /** The key the product detail was loaded with, so its cache can be updated optimistically. */
  cacheKey: string;
  favorite: boolean;
}

const favoritesApi = api.injectEndpoints({
  endpoints: (b) => ({
    favorites: b.query<Paged<ProductCard>, number>({
      query: (page) => ({ url: '/favorites', params: { page } }),
      providesTags: ['Favorite'],
    }),
    setFavorite: b.mutation<{ productId: string; isFavorite: boolean }, ToggleArg>({
      query: ({ productId, favorite }) => ({
        url: `/favorites/${productId}`,
        method: favorite ? 'PUT' : 'DELETE',
      }),
      invalidatesTags: ['Favorite'],
      /** Optimistic: flip the heart now, put it back if the server says no. */
      async onQueryStarted({ cacheKey, favorite }, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          productApi.util.updateQueryData('product', cacheKey, (draft) => {
            draft.isFavorite = favorite;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patch.undo();
        }
      },
    }),
  }),
});

export const { useFavoritesQuery, useSetFavoriteMutation } = favoritesApi;
