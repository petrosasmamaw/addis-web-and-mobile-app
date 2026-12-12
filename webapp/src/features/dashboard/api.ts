import { store } from '@/app/store';
import { userSet } from '@/features/auth/slice';
import { api, cleanParams } from '@/lib/api';
import type {
  MyElectrician,
  MyShop,
  OwnProduct,
  OwnProductRow,
  ProductInput,
  ProductStatus,
  ShopStats,
} from '@/lib/dashTypes';
import type { Paged, User } from '@/lib/types';
import { uploadFiles } from '@/lib/upload';

const dashApi = api.injectEndpoints({
  endpoints: (b) => ({
    // ----- account (all roles) -----
    updateMe: b.mutation<
      User,
      Partial<Pick<User, 'fullName' | 'telegramUsername' | 'address' | 'city' | 'email'>>
    >({
      query: (body) => ({ url: '/auth/me', method: 'PATCH', body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(userSet(data));
      },
      invalidatesTags: ['Me'],
    }),
    changePassword: b.mutation<unknown, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/password', method: 'PATCH', body }),
    }),

    // ----- shop -----
    myShop: b.query<MyShop, void>({ query: () => '/shop/me', providesTags: ['MyShop'] }),
    updateShop: b.mutation<
      MyShop,
      Partial<{ name: string; city: string; description: string | null }>
    >({
      query: (body) => ({ url: '/shop/me', method: 'PATCH', body }),
      invalidatesTags: ['MyShop', 'Me', 'Shop'],
    }),
    shopStats: b.query<ShopStats, number>({
      query: (days) => ({ url: '/shop/stats', params: { days } }),
      providesTags: ['MyShop'],
    }),
    ownProducts: b.query<
      Paged<OwnProductRow>,
      { q?: string; status?: ProductStatus; page: number; limit?: number }
    >({
      query: (p) => ({ url: '/shop/products', params: cleanParams(p) }),
      providesTags: ['OwnProduct'],
    }),
    ownProduct: b.query<OwnProduct, string>({
      query: (id) => `/shop/products/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'OwnProduct', id }],
    }),
    createProduct: b.mutation<OwnProduct, ProductInput>({
      query: (body) => ({ url: '/shop/products', method: 'POST', body }),
      invalidatesTags: ['OwnProduct', 'MyShop', { type: 'Product', id: 'LIST' }],
    }),
    updateProduct: b.mutation<OwnProduct, { id: string; body: Partial<ProductInput> }>({
      query: ({ id, body }) => ({ url: `/shop/products/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_r, _e, a) => [
        'OwnProduct',
        'MyShop',
        { type: 'Product', id: a.id },
        { type: 'Product', id: 'LIST' },
      ],
    }),
    deleteProduct: b.mutation<unknown, string>({
      query: (id) => ({ url: `/shop/products/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [
        'OwnProduct',
        'MyShop',
        { type: 'Product', id },
        { type: 'Product', id: 'LIST' },
      ],
    }),
    reorderImages: b.mutation<unknown, { id: string; imageIds: string[]; coverId?: string }>({
      query: ({ id, ...body }) => ({
        url: `/shop/products/${id}/images/order`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'OwnProduct', id: a.id }, 'Product'],
    }),
    deleteImage: b.mutation<unknown, { id: string; imageId: string }>({
      query: ({ id, imageId }) => ({
        url: `/shop/products/${id}/images/${imageId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_r, _e, a) => [{ type: 'OwnProduct', id: a.id }, 'Product'],
    }),

    // ----- electrician -----
    myElectrician: b.query<MyElectrician, void>({
      query: () => '/electrician/me',
      providesTags: ['MyElectrician'],
    }),
    updateElectrician: b.mutation<
      MyElectrician,
      Partial<{
        headline: string | null;
        bio: string | null;
        yearsExperience: number | null;
        serviceArea: string | null;
        isAvailable: boolean;
        skillIds: number[];
      }>
    >({
      query: (body) => ({ url: '/electrician/me', method: 'PATCH', body }),
      invalidatesTags: ['MyElectrician', 'Me', 'Electrician'],
    }),
    deletePortfolio: b.mutation<unknown, string>({
      query: (publicId) => ({
        url: `/electrician/me/portfolio/${publicId.split('/').map(encodeURIComponent).join('/')}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['MyElectrician', 'Electrician'],
    }),
  }),
});

export const {
  useUpdateMeMutation,
  useChangePasswordMutation,
  useMyShopQuery,
  useUpdateShopMutation,
  useShopStatsQuery,
  useOwnProductsQuery,
  useOwnProductQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useReorderImagesMutation,
  useDeleteImageMutation,
  useMyElectricianQuery,
  useUpdateElectricianMutation,
  useDeletePortfolioMutation,
} = dashApi;

type Tag = 'OwnProduct' | 'MyShop' | 'MyElectrician' | 'Me' | 'Product' | 'Shop' | 'Electrician';

/** Uploads through XHR (for progress), then refreshes the given cache tags. */
export async function upload<T>(
  path: string,
  field: 'image' | 'images',
  files: File[],
  tags: Tag[],
  onProgress?: (pct: number) => void,
) {
  const data = await uploadFiles<T>(
    path,
    field,
    files,
    () => store.getState().auth.accessToken,
    onProgress,
  );
  const productId = /^\/shop\/products\/([^/]+)\/images$/.exec(path)?.[1];
  if (productId && data && typeof data === 'object' && 'images' in data) {
    store.dispatch(
      dashApi.util.upsertQueryData('ownProduct', productId, data as unknown as OwnProduct),
    );
  }
  store.dispatch(api.util.invalidateTags(tags));
  return data;
}
