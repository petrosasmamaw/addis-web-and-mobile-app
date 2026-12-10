import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { authReducer, SESSION_HINT_KEY } from '@/features/auth/slice';
import { api } from '@/lib/api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

setupListeners(store.dispatch);

// Remember whether this browser holds a session, so the boot refresh is skipped for
// visitors who never logged in (it would only return 401).
store.subscribe(() => {
  const { status, user } = store.getState().auth;
  if (status !== 'ready') return;
  try {
    if (user) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    /* storage unavailable */
  }
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
