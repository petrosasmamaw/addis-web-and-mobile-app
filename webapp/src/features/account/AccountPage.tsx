import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { useToast } from '@/app/toast';
import { Avatar, Button, FormField, Input, PasswordInput } from '@/components/ui';
import { useAuth } from '@/features/auth/hooks';
import { useChangePasswordMutation, useUpdateMeMutation } from '@/features/dashboard/api';
import { PageHeader } from '@/features/dashboard/common';
import type { User } from '@/lib/types';
import { applyFieldErrors } from '@/lib/errors';
import { formatPhone, useDocumentMeta } from '@/lib/format';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  telegramUsername: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^@?[A-Za-z0-9_]{5,32}$/.test(v),
      'Use 5–32 letters, numbers or underscores',
    ),
  address: z.string().trim().max(200),
  city: z.string().trim().max(80),
  email: z.union([z.literal(''), z.string().trim().email('Enter a valid email')]),
});
type ProfileValues = z.infer<typeof profileSchema>;

const pwSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .regex(/[A-Za-z]/, 'Include a letter')
      .regex(/\d/, 'Include a number'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, {
    path: ['confirm'],
    message: 'Passwords do not match',
  });
type PwValues = z.infer<typeof pwSchema>;

const toValues = (u: User | null): ProfileValues => ({
  fullName: u?.fullName ?? '',
  telegramUsername: u?.telegramUsername ?? '',
  address: u?.address ?? '',
  city: u?.city ?? '',
  email: u?.email ?? '',
});

export function AccountPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('account.title', 'Account settings'));
  const { user } = useAuth();
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-4 md:px-0 md:py-6">
      <PageHeader
        eyebrow={t('account.eyebrow', 'My account')}
        title={t('account.title', 'Account settings')}
      >
        {user && (
          <div className="flex items-center gap-4">
            <span className="rounded-full ring-2 ring-accent ring-offset-2 ring-offset-ink">
              <Avatar src={user.avatarUrl} name={user.fullName} size={56} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-h3 text-white">{user.fullName}</span>
              <span className="block text-small text-volt tabular">{formatPhone(user.phone)}</span>
            </span>
          </div>
        )}
      </PageHeader>
      <div className="flex flex-col gap-4">
        <ProfileForm key={user?.id} user={user} />
        <PasswordForm />
      </div>
    </div>
  );
}

function ProfileForm({ user }: { user: User | null }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [save] = useUpdateMeMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, reset } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: toValues(user),
  });
  const fe = formState.errors;
  return (
    <form
      noValidate
      className="card flex flex-col gap-5 p-5 md:p-6"
      onSubmit={handleSubmit(async (v) => {
        setBanner(null);
        try {
          const u = await save({
            fullName: v.fullName,
            telegramUsername: v.telegramUsername.replace(/^@/, '') || null,
            address: v.address || null,
            city: v.city || null,
            email: v.email || null,
          }).unwrap();
          reset(toValues(u));
          toast(t('dash.saved', 'Changes saved'), 'success');
        } catch (e) {
          setBanner(
            applyFieldErrors(e, setError, [
              'fullName',
              'telegramUsername',
              'address',
              'city',
              'email',
            ]),
          );
        }
      })}
    >
      <h2 className="section-title text-h3">{t('account.profile', 'Profile')}</h2>
      {banner && (
        <p role="alert" className="rounded-control bg-danger-tint px-3 py-2 text-small text-danger">
          {banner}
        </p>
      )}
      <FormField label={t('auth.fullName', 'Full name')} error={fe.fullName?.message}>
        {(a) => <Input {...a} {...register('fullName')} autoComplete="name" />}
      </FormField>
      <FormField
        label={t('account.telegram', 'Telegram username')}
        optional
        error={fe.telegramUsername?.message}
      >
        {(a) => <Input {...a} {...register('telegramUsername')} prefix="@" />}
      </FormField>
      <FormField label={t('account.email', 'Email')} optional error={fe.email?.message}>
        {(a) => <Input {...a} {...register('email')} type="email" autoComplete="email" />}
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label={t('auth.city', 'City')} optional error={fe.city?.message}>
          {(a) => <Input {...a} {...register('city')} />}
        </FormField>
        <FormField label={t('account.address', 'Address')} optional error={fe.address?.message}>
          {(a) => <Input {...a} {...register('address')} autoComplete="street-address" />}
        </FormField>
      </div>
      <div>
        <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
          {t('dash.saveChanges', 'Save changes')}
        </Button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const { t } = useTranslation();
  const toast = useToast();
  const [change] = useChangePasswordMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, reset } = useForm<PwValues>({
    resolver: zodResolver(pwSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const fe = formState.errors;
  return (
    <form
      noValidate
      className="card mt-4 flex flex-col gap-5 p-5 md:p-6"
      onSubmit={handleSubmit(async (v) => {
        setBanner(null);
        try {
          await change({ currentPassword: v.currentPassword, newPassword: v.newPassword }).unwrap();
          reset();
          toast(t('account.pwChanged', 'Password changed'), 'success');
        } catch (e) {
          setBanner(applyFieldErrors(e, setError, ['currentPassword', 'newPassword']));
        }
      })}
    >
      <h2 className="section-title text-h3">{t('account.password', 'Change password')}</h2>
      {banner && (
        <p role="alert" className="rounded-control bg-danger-tint px-3 py-2 text-small text-danger">
          {banner}
        </p>
      )}
      <FormField
        label={t('account.currentPw', 'Current password')}
        error={fe.currentPassword?.message}
      >
        {(a) => (
          <PasswordInput {...a} {...register('currentPassword')} autoComplete="current-password" />
        )}
      </FormField>
      <FormField
        label={t('account.newPw', 'New password')}
        hint={t('auth.passwordHint', 'At least 8 characters with a letter and a number.')}
        error={fe.newPassword?.message}
      >
        {(a) => <PasswordInput {...a} {...register('newPassword')} autoComplete="new-password" />}
      </FormField>
      <FormField label={t('account.confirmPw', 'Confirm new password')} error={fe.confirm?.message}>
        {(a) => <PasswordInput {...a} {...register('confirm')} autoComplete="new-password" />}
      </FormField>
      <div>
        <Button type="submit" variant="secondary" loading={formState.isSubmitting}>
          {t('account.password', 'Change password')}
        </Button>
      </div>
    </form>
  );
}
