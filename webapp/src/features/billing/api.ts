import { store } from '@/app/store';
import { api, cleanParams } from '@/lib/api';
import type { Paged } from '@/lib/types';
import { uploadFiles } from '@/lib/upload';

export type PayMethod = 'cbe' | 'telebirr';
export type BillingStatus = 'off' | 'active' | 'due_soon' | 'expired' | 'unpaid';
export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface Payment {
  id: string;
  kind: 'shop' | 'electrician';
  method: PayMethod;
  amount: number;
  reference: string | null;
  screenshotUrl: string;
  status: PaymentStatus;
  rejectionReason: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PayAccount {
  name: string;
  number: string;
}

export interface MyBilling {
  enabled: boolean;
  status: BillingStatus;
  locked: boolean;
  paidUntil: string | null;
  daysLeft: number | null;
  fee: number;
  periodDays: number;
  reminderDays: number;
  accounts: { cbe: PayAccount | null; telebirr: PayAccount | null };
  pending: Payment | null;
  lastRejected: Payment | null;
  history: Payment[];
}

export interface PaymentSettings {
  enabled: boolean;
  cbeAccountName: string | null;
  cbeAccountNumber: string | null;
  telebirrName: string | null;
  telebirrNumber: string | null;
  shopFee: number;
  electricianFee: number;
  periodDays: number;
  reminderDays: number;
  updatedAt: string;
}

export interface AdminPayment extends Payment {
  user: { id: string; fullName: string; phone: string };
  name: string;
  paidUntil: string | null;
}

const billingApi = api.injectEndpoints({
  endpoints: (b) => ({
    myBilling: b.query<MyBilling, void>({ query: () => '/billing/me', providesTags: ['Billing'] }),
    paymentSettings: b.query<PaymentSettings, void>({
      query: () => '/admin/billing/settings',
      providesTags: ['Billing'],
    }),
    savePaymentSettings: b.mutation<PaymentSettings, Omit<PaymentSettings, 'updatedAt'>>({
      query: (body) => ({ url: '/admin/billing/settings', method: 'PUT', body }),
      invalidatesTags: ['Billing', 'Product', 'Shop', 'Electrician'],
    }),
    adminPayments: b.query<Paged<AdminPayment>, { status?: PaymentStatus; page: number }>({
      query: (p) => ({ url: '/admin/billing/payments', params: cleanParams({ ...p, limit: 20 }) }),
      providesTags: ['Billing'],
    }),
    approvePayment: b.mutation<unknown, string>({
      query: (id) => ({ url: `/admin/billing/payments/${id}/approve`, method: 'POST' }),
      invalidatesTags: ['Billing', 'Admin', 'Product', 'Shop', 'Electrician'],
    }),
    rejectPayment: b.mutation<unknown, { id: string; reason: string }>({
      query: ({ id, reason }) => ({
        url: `/admin/billing/payments/${id}/reject`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Billing'],
    }),
  }),
});

export const {
  useMyBillingQuery,
  usePaymentSettingsQuery,
  useSavePaymentSettingsMutation,
  useAdminPaymentsQuery,
  useApprovePaymentMutation,
  useRejectPaymentMutation,
} = billingApi;

/** Sends the screenshot with the chosen method; refreshes the bill afterwards. */
export async function sendPayment(
  method: PayMethod,
  reference: string,
  file: File,
  onProgress?: (pct: number) => void,
) {
  const data = await uploadFiles<MyBilling>(
    '/billing/me/payments',
    'image',
    [file],
    () => store.getState().auth.accessToken,
    onProgress,
    reference.trim() ? { method, reference: reference.trim() } : { method },
  );
  store.dispatch(api.util.invalidateTags(['Billing']));
  return data;
}

export const birr = (n: number) => `${n.toLocaleString()} Birr`;
