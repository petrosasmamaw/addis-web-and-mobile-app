import type { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from './store';
import { ToastProvider } from './toast';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      <ToastProvider>{children}</ToastProvider>
    </Provider>
  );
}
