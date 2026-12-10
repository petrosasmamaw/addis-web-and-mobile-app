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

/** localStorage flag: set while logged in, so app boot only tries /auth/refresh when a cookie may exist. */
export const SESSION_HINT_KEY = 'em_has_session';

export const { sessionSet, userSet, loggedOut } = slice.actions;
export const authReducer = slice.reducer;
