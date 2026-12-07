import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Session, User } from '@/lib/types';

interface AuthState {
  user: User | null;
  /** In memory only; the refresh token lives in an httpOnly cookie. */
  accessToken: string | null;
  /** 'booting' until the first /auth/refresh finishes. */
  status: 'booting' | 'ready';
}

const initialState: AuthState = { user: null, accessToken: null, status: 'booting' };

const slice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionSet(state, { payload }: PayloadAction<Session>) {
      state.user = payload.user;
      state.accessToken = payload.accessToken;
      state.status = 'ready';
    },
    userSet(state, { payload }: PayloadAction<User>) {
      state.user = payload;
    },
    loggedOut(state) {
      state.user = null;
      state.accessToken = null;
      state.status = 'ready';
    },
  },
});

export const { sessionSet, userSet, loggedOut } = slice.actions;
export const authReducer = slice.reducer;
