import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { Avatar, buttonClass, Dropdown, type MenuItem } from '@/components/ui';
import { useLogoutMutation } from './api';
import { useAuth } from './hooks';

/** `compact`: phone header — guests get a round person button instead of two text buttons. */
export function AccountMenu({ compact }: { compact?: boolean } = {}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [logout] = useLogoutMutation();

  if (!user) {
    const next = encodeURIComponent(loc.pathname + loc.search);
    if (compact)
      return (
        <Link
          to={`/login?next=${next}`}
          aria-label={t('auth.login')}
          title={t('auth.login')}
          className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-volt-ink"
        >
          <UserRound size={19} strokeWidth={2} />
        </Link>
      );
    return (
      <div className="flex items-center gap-1">
        <Link
          to={`/login?next=${next}`}
          className={buttonClass('ghost', 'md', 'hidden sm:inline-flex')}
        >
          {t('auth.login')}
        </Link>
        <Link
          to={`/register?next=${next}`}
          className={buttonClass('primary', 'md', 'px-3 sm:px-4')}
        >
          {t('auth.register')}
        </Link>
      </div>
    );
  }

  const items: MenuItem[] = [];
  if (user.role === 'shop' || user.role === 'electrician')
    items.push({ label: t('account.dashboard'), onSelect: () => nav('/dashboard') });
  if (user.role === 'super_admin')
    items.push({ label: t('account.admin'), onSelect: () => nav('/admin') });
  items.push({ label: t('account.favorites'), onSelect: () => nav('/favorites') });
  const settings =
    user.role === 'super_admin'
      ? '/admin/account'
      : user.role === 'customer'
        ? '/account'
        : '/dashboard/account';
  items.push({ label: t('account.title', 'Account settings'), onSelect: () => nav(settings) });
  items.push({ label: t('auth.logout'), onSelect: () => void logout().then(() => nav('/')) });

  return (
    <Dropdown
      label={t('account.menu', { name: user.fullName })}
      items={items}
      trigger={<Avatar src={user.avatarUrl} name={user.fullName} size={36} />}
    />
  );
}
