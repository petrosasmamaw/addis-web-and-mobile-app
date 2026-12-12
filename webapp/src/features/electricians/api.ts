import { api, cleanParams } from '@/lib/api';
import type { ElectricianCard, ElectricianDetail, Paged, Skill } from '@/lib/types';

export interface ElectricianFilters {
  q?: string;
  skill?: string[];
  city?: string;
  available?: boolean;
  page: number;
}

export const electriciansApi = api.injectEndpoints({
  endpoints: (b) => ({
    skills: b.query<Skill[], void>({
      query: () => '/skills',
      providesTags: ['Skill'],
      keepUnusedDataFor: 3600,
    }),
    electricians: b.query<Paged<ElectricianCard>, ElectricianFilters & { limit?: number }>({
      query: (f) => ({ url: '/electricians', params: cleanParams(f) }),
      providesTags: (result) =>
        result?.items
          ? [
              ...result.items.map((e) => ({ type: 'Electrician' as const, id: e.id })),
              { type: 'Electrician' as const, id: 'LIST' },
            ]
          : [{ type: 'Electrician' as const, id: 'LIST' }],
      keepUnusedDataFor: 180,
    }),
    electrician: b.query<ElectricianDetail, string>({ query: (id) => `/electricians/${id}` }),
  }),
});

export const { useSkillsQuery, useElectriciansQuery, useElectricianQuery } = electriciansApi;
