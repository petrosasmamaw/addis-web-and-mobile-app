import { api, cleanParams } from '@/lib/api';
import type {
  AdminCategory,
  AdminDashboard,
  AdminElectrician,
  AdminProduct,
  AdminShop,
  AdminShopStats,
  AdminElectricianStats,
  NewShopAccount,
  NewElectricianAccount,
  AdminShopDetail,
  AdminSkill,
  AdminUser,
  ApprovalAction,
  AuditEntry,
  ProductStatus,
} from '@/lib/dashTypes';
import type { Paged, ReviewStatus, Role } from '@/lib/types';

export type ReviewKind = 'shops' | 'electricians';
interface ListArgs {
  status?: ReviewStatus;
  q?: string;
  page: number;
  limit?: number;
}

const adminApi = api.injectEndpoints({
  endpoints: (b) => ({
    adminDashboard: b.query<AdminDashboard, void>({
      query: () => '/admin/dashboard',
      providesTags: ['Admin'],
    }),
    adminShops: b.query<Paged<AdminShop>, ListArgs>({
      query: (p) => ({ url: '/admin/shops', params: cleanParams(p) }),
      providesTags: ['Admin'],
    }),
    adminShop: b.query<AdminShopDetail, string>({
      query: (id) => `/admin/shops/${id}`,
      providesTags: ['Admin'],
    }),
    adminShopProducts: b.query<
      Paged<AdminProduct>,
      { id: string; page: number; status?: ProductStatus }
    >({
      query: ({ id, ...p }) => ({
        url: `/admin/shops/${id}/products`,
        params: cleanParams({ ...p, limit: 10 }),
      }),
      providesTags: ['Admin'],
    }),
    adminElectricians: b.query<Paged<AdminElectrician>, ListArgs>({
      query: (p) => ({ url: '/admin/electricians', params: cleanParams(p) }),
      providesTags: ['Admin'],
    }),
    adminElectrician: b.query<AdminElectrician, string>({
      query: (id) => `/admin/electricians/${id}`,
      providesTags: ['Admin'],
    }),
    adminShopStats: b.query<AdminShopStats, void>({
      query: () => '/admin/shops/stats',
      providesTags: ['Admin'],
    }),
    adminElectricianStats: b.query<AdminElectricianStats, void>({
      query: () => '/admin/electricians/stats',
      providesTags: ['Admin'],
    }),
    createShop: b.mutation<AdminShopDetail, NewShopAccount>({
      query: (body) => ({ url: '/admin/shops', method: 'POST', body }),
      invalidatesTags: ['Admin', 'Shop'],
    }),
    createElectrician: b.mutation<AdminElectrician, NewElectricianAccount>({
      query: (body) => ({ url: '/admin/electricians', method: 'POST', body }),
      invalidatesTags: ['Admin', 'Electrician'],
    }),
    review: b.mutation<
      unknown,
      { kind: ReviewKind; id: string; action: ApprovalAction; reason?: string }
    >({
      query: ({ kind, id, action, reason }) => ({
        url: `/admin/${kind}/${id}/${action}`,
        method: 'POST',
        body: reason ? { reason } : {},
      }),
      invalidatesTags: ['Admin', 'Shop', 'Electrician', 'Product'],
    }),
    adminProducts: b.query<
      Paged<AdminProduct>,
      { q?: string; status?: ProductStatus; category?: string; page: number }
    >({
      query: (p) => ({ url: '/admin/products', params: cleanParams({ ...p, limit: 20 }) }),
      providesTags: ['Admin'],
    }),
    hideProduct: b.mutation<unknown, { id: string; hide: boolean; reason?: string }>({
      query: ({ id, hide, reason }) => ({
        url: `/admin/products/${id}/${hide ? 'hide' : 'unhide'}`,
        method: 'POST',
        body: hide ? { reason } : {},
      }),
      invalidatesTags: ['Admin', 'Product'],
    }),
    adminUsers: b.query<
      Paged<AdminUser>,
      { role?: Role; active?: boolean; q?: string; page: number }
    >({
      query: (p) => ({ url: '/admin/users', params: cleanParams({ ...p, limit: 20 }) }),
      providesTags: ['Admin'],
    }),
    setUserActive: b.mutation<unknown, { id: string; isActive: boolean }>({
      query: ({ id, isActive }) => ({
        url: `/admin/users/${id}/active`,
        method: 'PATCH',
        body: { isActive },
      }),
      invalidatesTags: ['Admin'],
    }),
    audit: b.query<Paged<AuditEntry>, { entity?: string; page: number }>({
      query: (p) => ({ url: '/admin/audit-logs', params: cleanParams({ ...p, limit: 30 }) }),
      providesTags: ['Admin'],
    }),
    adminCategories: b.query<AdminCategory[], void>({
      query: () => '/admin/categories',
      providesTags: ['Category'],
    }),
    saveCategory: b.mutation<
      AdminCategory,
      {
        id?: number;
        body: Partial<{
          name: string;
          parentId: number | null;
          icon: string | null;
          sortOrder: number;
          isActive: boolean;
        }>;
      }
    >({
      query: ({ id, body }) =>
        id
          ? { url: `/admin/categories/${id}`, method: 'PATCH', body }
          : { url: '/admin/categories', method: 'POST', body },
      invalidatesTags: ['Category'],
    }),
    deleteCategory: b.mutation<{ deleted: boolean; deactivated: boolean }, number>({
      query: (id) => ({ url: `/admin/categories/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Category'],
    }),
    setCategoryImage: b.mutation<unknown, { id: number; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('image', file);
        return { url: `/admin/categories/${id}/image`, method: 'PUT', body };
      },
      invalidatesTags: ['Category'],
    }),
    clearCategoryImage: b.mutation<unknown, number>({
      query: (id) => ({ url: `/admin/categories/${id}/image`, method: 'DELETE' }),
      invalidatesTags: ['Category'],
    }),
    adminSkills: b.query<AdminSkill[], void>({
      query: () => '/admin/skills',
      providesTags: ['Skill'],
    }),
    saveSkill: b.mutation<
      AdminSkill,
      { id?: number; body: Partial<{ name: string; isActive: boolean }> }
    >({
      query: ({ id, body }) =>
        id
          ? { url: `/admin/skills/${id}`, method: 'PATCH', body }
          : { url: '/admin/skills', method: 'POST', body },
      invalidatesTags: ['Skill'],
    }),
    deleteSkill: b.mutation<{ deleted: boolean; deactivated: boolean }, number>({
      query: (id) => ({ url: `/admin/skills/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Skill'],
    }),
    setSkillImage: b.mutation<unknown, { id: number; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append('image', file);
        return { url: `/admin/skills/${id}/image`, method: 'PUT', body };
      },
      invalidatesTags: ['Skill'],
    }),
    clearSkillImage: b.mutation<unknown, number>({
      query: (id) => ({ url: `/admin/skills/${id}/image`, method: 'DELETE' }),
      invalidatesTags: ['Skill'],
    }),
  }),
});

export const {
  useAdminDashboardQuery,
  useAdminShopsQuery,
  useAdminShopQuery,
  useAdminShopProductsQuery,
  useAdminElectriciansQuery,
  useAdminElectricianQuery,
  useReviewMutation,
  useAdminShopStatsQuery,
  useAdminElectricianStatsQuery,
  useCreateShopMutation,
  useCreateElectricianMutation,
  useAdminProductsQuery,
  useHideProductMutation,
  useAdminUsersQuery,
  useSetUserActiveMutation,
  useAuditQuery,
  useAdminCategoriesQuery,
  useSaveCategoryMutation,
  useAdminSkillsQuery,
  useSaveSkillMutation,
  useDeleteCategoryMutation,
  useSetCategoryImageMutation,
  useClearCategoryImageMutation,
  useDeleteSkillMutation,
  useSetSkillImageMutation,
  useClearSkillImageMutation,
} = adminApi;
