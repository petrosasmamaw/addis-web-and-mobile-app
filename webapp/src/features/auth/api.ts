import { api } from '@/lib/api';
import type { Role, Session, User } from '@/lib/types';
import { loggedOut, sessionSet, userSet } from './slice';

export type RegisterRole = Exclude<Role, 'super_admin'>;
export interface RegisterBody {
  fullName: string;
  phone: string;
  password: string;
  email?: string;
  shopName?: string;
  city?: string;
  description?: string;
}

const authApi = api.injectEndpoints({
  endpoints: (b) => ({
    login: b.mutation<Session, { phone: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(sessionSet(data));
        dispatch(api.util.resetApiState());
      },
    }),
    register: b.mutation<Session, { role: RegisterRole; body: RegisterBody }>({
      query: ({ role, body }) => ({ url: `/auth/register/${role}`, method: 'POST', body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(sessionSet(data));
        dispatch(api.util.resetApiState());
      },
    }),
    logout: b.mutation<unknown, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        await queryFulfilled.catch(() => undefined);
        dispatch(loggedOut());
        dispatch(api.util.resetApiState());
      },
    }),
    me: b.query<User, void>({
      query: () => '/auth/me',
      providesTags: ['Me'],
      keepUnusedDataFor: 180,
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled;
        dispatch(userSet(data));
      },
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation, useLogoutMutation, useMeQuery } = authApi;
