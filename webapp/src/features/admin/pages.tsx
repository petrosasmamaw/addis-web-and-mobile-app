import { ArrowDown, ArrowUp, ImageOff, Plus, Search, Trash2, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useToast } from '@/app/toast';
import { BarList, LineChart } from '@/components/charts';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Stat,
  StatusBadge,
  Switch,
  Tabs,
  categoryIcon,
  skillIcon,
  type Column,
} from '@/components/ui';
import { PageHeader, ReasonModal, fmtDate } from '@/features/dashboard/common';
import type {
  AdminCategory,
  AdminElectrician,
  AdminProduct,
  AdminShop,
  AdminUser,
  ApprovalAction,
  AuditEntry,
  NewElectricianAccount,
  NewShopAccount,
  ProductStatus,
} from '@/lib/dashTypes';
import { errorMessage } from '@/lib/errors';
import { cloudinaryThumb, formatPhone, formatPrice, useDocumentMeta } from '@/lib/format';
import type { ReviewStatus, Role } from '@/lib/types';
import {
  useAdminCategoriesQuery,
  useAdminDashboardQuery,
  useAdminElectricianQuery,
  useAdminElectriciansQuery,
  useAdminProductsQuery,
  useAdminShopProductsQuery,
  useAdminShopQuery,
  useAdminShopsQuery,
  useAdminSkillsQuery,
  useAdminUsersQuery,
  useAuditQuery,
  useHideProductMutation,
  useReviewMutation,
  useAdminShopStatsQuery,
  useAdminElectricianStatsQuery,
  useCreateShopMutation,
  useCreateElectricianMutation,
  useSaveCategoryMutation,
  useSaveSkillMutation,
  useSetUserActiveMutation,
  useDeleteCategoryMutation,
  useSetCategoryImageMutation,
  useClearCategoryImageMutation,
  useDeleteSkillMutation,
  useSetSkillImageMutation,
  useClearSkillImageMutation,
  type ReviewKind,
} from './api';

const ic = { size: 16, strokeWidth: 1.75 };

function useDebounced(v: string, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const id = setTimeout(() => setD(v.trim()), ms);
    return () => clearTimeout(id);
  }, [v, ms]);
  return d;
}

function SearchBox({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
}) {
  return (
    <div className="w-full max-w-xs">
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        leading={<Search {...ic} />}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function Loadable<T>({
  q,
  children,
}: {
  q: { isLoading: boolean; isError: boolean; data?: T; error?: unknown; refetch: () => unknown };
  children: (d: T) => ReactNode;
}) {
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError || !q.data)
    return <ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} />;
  return <>{children(q.data)}</>;
}

/** Page number that resets to 1 whenever `key` (the filters) changes. */
function usePageFor(key: string) {
  const [s, setS] = useState({ key, page: 1 });
  return [s.key === key ? s.page : 1, (page: number) => setS({ key, page })] as const;
}

/* ---------------- Dashboard ---------------- */
export function AdminDashboardPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.dashboard', 'Dashboard'));
  const q = useAdminDashboardQuery();
  return (
    <>
      <PageHeader title={t('admin.dashboard', 'Dashboard')} />
      <Loadable q={q}>
        {(d) => (
          <div className="flex flex-col gap-10">
            {(d.pending.shops > 0 || d.pending.electricians > 0) && (
              <Link
                to="/admin/approvals"
                className="rounded-control bg-warning-tint px-4 py-3 text-body text-ink hover:underline"
              >
                {t('admin.pendingNote', {
                  defaultValue:
                    '{{shops}} shops and {{electricians}} electricians are waiting for review.',
                  shops: d.pending.shops,
                  electricians: d.pending.electricians,
                })}
              </Link>
            )}
            <div className="grid grid-cols-2 gap-y-6 lg:grid-cols-4 lg:divide-x lg:divide-line">
              {(
                [
                  [
                    t('admin.users', 'Users'),
                    d.counts.users,
                    t('admin.inactiveN', {
                      defaultValue: '{{n}} inactive',
                      n: d.counts.inactiveUsers,
                    }),
                  ],
                  [
                    t('admin.shops', 'Shops'),
                    d.counts.shops,
                    t('admin.approvedN', {
                      defaultValue: '{{n}} approved',
                      n: d.counts.approvedShops,
                    }),
                  ],
                  [
                    t('admin.electricians', 'Electricians'),
                    d.counts.electricians,
                    t('admin.approvedN', {
                      defaultValue: '{{n}} approved',
                      n: d.counts.approvedElectricians,
                    }),
                  ],
                  [
                    t('admin.products', 'Products'),
                    d.counts.products,
                    t('admin.publishedN', {
                      defaultValue: '{{n}} published',
                      n: d.counts.publishedProducts,
                    }),
                  ],
                ] as const
              ).map(([label, v, sub]) => (
                <div key={label} className="lg:px-6 lg:first:pl-0">
                  <Stat
                    label={label}
                    value={<span className="tabular">{v.toLocaleString()}</span>}
                  />
                  <p className="mt-1 text-small text-muted">{sub}</p>
                </div>
              ))}
            </div>
            <section>
              <h2 className="mb-3 text-h3">{t('admin.activity', 'Views & contact clicks')}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    [t('admin.productViews', 'Product views'), d.activity.productViews],
                    [
                      t('admin.productContacts', 'Product contact clicks'),
                      d.activity.productContactClicks,
                    ],
                    [t('admin.shopViews', 'Shop page views'), d.activity.shopViews],
                    [t('admin.shopContacts', 'Shop contact clicks'), d.activity.shopContactClicks],
                    [t('admin.electricianViews', 'Electrician views'), d.activity.electricianViews],
                    [
                      t('admin.electricianContacts', 'Electrician contact clicks'),
                      d.activity.electricianContactClicks,
                    ],
                  ] as const
                ).map(([label, a]) => (
                  <div key={label} className="rounded-xl border border-line bg-surface p-4">
                    <Stat
                      label={label}
                      value={<span className="tabular">{a.total.toLocaleString()}</span>}
                    />
                    <p className="mt-1 text-small text-muted">
                      {t('admin.last30N', {
                        defaultValue: '{{n}} in the last 30 days',
                        n: a.last30d.toLocaleString(),
                      })}
                    </p>
                  </div>
                ))}
              </div>
            </section>
            <div className="grid gap-10 lg:grid-cols-[2fr_1fr]">
              <section>
                <h2 className="mb-3 text-h3">{t('admin.signups', 'Sign-ups, last 30 days')}</h2>
                <LineChart
                  label={t('admin.signups', 'Sign-ups, last 30 days')}
                  data={d.signups}
                  series={[
                    {
                      key: 'count',
                      label: t('admin.signupsShort', 'Sign-ups'),
                      color: 'var(--color-ink)',
                    },
                  ]}
                />
              </section>
              <section>
                <h2 className="mb-3 text-h3">{t('admin.topShops', 'Top shops by views')}</h2>
                <BarList
                  emptyLabel={t('dash.noViews', 'No views yet.')}
                  items={d.topShops.map((s) => ({ key: s.id, label: s.name, value: s.views }))}
                />
                <h2 className="mt-8 mb-3 text-h3">
                  {t('admin.topElectricians', 'Top electricians by views')}
                </h2>
                <BarList
                  emptyLabel={t('dash.noViews', 'No views yet.')}
                  items={d.topElectricians.map((e) => ({
                    key: e.id,
                    label: e.fullName,
                    value: e.views,
                  }))}
                />
              </section>
            </div>
          </div>
        )}
      </Loadable>
    </>
  );
}

/* ---------------- Approvals ---------------- */
type StatusFilter = 'all' | ReviewStatus;

function useReviewAction() {
  const { t } = useTranslation();
  const toast = useToast();
  const [review, state] = useReviewMutation();
  const [pending, setPending] = useState<{
    kind: ReviewKind;
    id: string;
    action: 'reject' | 'suspend';
    name: string;
  } | null>(null);
  const run = async (kind: ReviewKind, id: string, action: ApprovalAction, reason?: string) => {
    try {
      await review({ kind, id, action, reason }).unwrap();
      toast(t(`admin.done.${action}`), 'success');
      setPending(null);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  const actions = (kind: ReviewKind, id: string, name: string, status: ReviewStatus) => (
    <div className="flex justify-end gap-2">
      {status === 'pending' && (
        <>
          <Button
            size="sm"
            loading={
              state.isLoading &&
              state.originalArgs?.id === id &&
              state.originalArgs.action === 'approve'
            }
            onClick={() => void run(kind, id, 'approve')}
          >
            {t('admin.approve', 'Approve')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setPending({ kind, id, action: 'reject', name })}
          >
            {t('admin.reject', 'Reject')}
          </Button>
        </>
      )}
      {status === 'approved' && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setPending({ kind, id, action: 'suspend', name })}
        >
          {t('admin.suspend', 'Suspend')}
        </Button>
      )}
      {status === 'suspended' && (
        <Button size="sm" variant="secondary" onClick={() => void run(kind, id, 'reinstate')}>
          {t('admin.reinstate', 'Reinstate')}
        </Button>
      )}
    </div>
  );
  const modal = (
    <ReasonModal
      key={pending ? `${pending.id}-${pending.action}` : 'none'}
      open={Boolean(pending)}
      title={pending ? t(`admin.${pending.action}Title`, { name: pending.name }) : ''}
      confirmLabel={
        pending?.action === 'suspend' ? t('admin.suspend', 'Suspend') : t('admin.reject', 'Reject')
      }
      loading={state.isLoading}
      onClose={() => setPending(null)}
      onConfirm={(reason) => pending && void run(pending.kind, pending.id, pending.action, reason)}
    />
  );
  return { actions, modal };
}

export function ApprovalsPage() {
  return <ProviderList mode="approvals" />;
}

/** All shops: stats on top, add a shop, click a row for its items and status. */
export function ShopsPage() {
  return <ProviderList mode="shops" />;
}

/** All electricians: stats on top, add an electrician, click a row for details and status. */
export function ElectriciansPage() {
  return <ProviderList mode="electricians" />;
}

function ProviderList({ mode }: { mode: 'approvals' | ReviewKind }) {
  const { t } = useTranslation();
  const title =
    mode === 'shops'
      ? t('admin.shops', 'Shops')
      : mode === 'electricians'
        ? t('admin.electricians', 'Electricians')
        : t('admin.approvals', 'Approvals');
  useDocumentMeta(title);
  const [kind, setKind] = useState<ReviewKind>(mode === 'electricians' ? 'electricians' : 'shops');
  const [status, setStatus] = useState<StatusFilter>(mode === 'approvals' ? 'pending' : 'all');
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [open, setOpen] = useState<string | null>(null);
  const [page, setPage] = usePageFor(JSON.stringify([kind, status, dq]));
  const dash = useAdminDashboardQuery(undefined, { skip: mode !== 'approvals' });
  const args = {
    status: status === 'all' ? undefined : status,
    q: dq || undefined,
    page,
    limit: 20,
  };
  const shops = useAdminShopsQuery(args, { skip: kind !== 'shops' });
  const els = useAdminElectriciansQuery(args, { skip: kind !== 'electricians' });
  const { actions, modal } = useReviewAction();

  const statusOpts = [
    { value: 'all', label: t('dash.all', 'All') },
    ...(['pending', 'approved', 'rejected', 'suspended'] as const).map((s) => ({
      value: s,
      label: t(`rstatus.${s}`),
    })),
  ];

  const shopCols: Column<AdminShop>[] = [
    {
      key: 'shop',
      header: t('admin.shop', 'Shop'),
      cell: (s) => (
        <button
          type="button"
          onClick={() => setOpen(s.id)}
          className="flex items-center gap-3 text-left"
        >
          <Avatar src={cloudinaryThumb(s.logoUrl, 80)} name={s.name} size={36} />
          <span className="min-w-0">
            <span className="block font-medium text-ink hover:underline">{s.name}</span>
            <span className="block text-small text-muted">{s.city}</span>
          </span>
        </button>
      ),
    },
    {
      key: 'owner',
      header: t('admin.owner', 'Owner'),
      cell: (s) => (
        <>
          <span className="block text-ink">{s.owner.fullName}</span>
          <span className="block text-small text-muted tabular">{formatPhone(s.owner.phone)}</span>
        </>
      ),
    },
    {
      key: 'products',
      header: t('admin.products', 'Products'),
      align: 'right',
      cell: (s) => <span className="tabular">{s.productCount}</span>,
    },
    {
      key: 'views',
      header: t('admin.views30Short', 'Views (30d)'),
      align: 'right',
      cell: (s) => <span className="tabular">{s.views30d}</span>,
    },
    {
      key: 'contacts',
      header: t('admin.contacts30Short', 'Contacts (30d)'),
      align: 'right',
      cell: (s) => <span className="tabular">{s.contactClicks30d}</span>,
    },
    {
      key: 'status',
      header: t('dash.status', 'Status'),
      cell: (s) => (
        <>
          <StatusBadge status={s.status} label={t(`rstatus.${s.status}`)} />
          {s.rejectionReason && s.status !== 'pending' && (
            <p className="mt-1 max-w-56 truncate text-small text-muted">{s.rejectionReason}</p>
          )}
        </>
      ),
    },
    {
      key: 'created',
      header: t('admin.submitted', 'Submitted'),
      cell: (s) => <span className="text-muted">{fmtDate(s.createdAt)}</span>,
    },
    {
      key: 'act',
      header: <span className="sr-only">{t('dash.actions', 'Actions')}</span>,
      align: 'right',
      cell: (s) => actions('shops', s.id, s.name, s.status),
    },
  ];
  const elCols: Column<AdminElectrician>[] = [
    {
      key: 'el',
      header: t('admin.electrician', 'Electrician'),
      cell: (e) => (
        <button
          type="button"
          onClick={() => setOpen(e.id)}
          className="flex items-center gap-3 text-left"
        >
          <Avatar src={cloudinaryThumb(e.avatarUrl, 80)} name={e.fullName} size={36} />
          <span className="min-w-0">
            <span className="block font-medium text-ink hover:underline">{e.fullName}</span>
            <span className="block max-w-56 truncate text-small text-muted">
              {e.headline ?? '—'}
            </span>
          </span>
        </button>
      ),
    },
    {
      key: 'phone',
      header: t('admin.phone', 'Phone'),
      cell: (e) => <span className="tabular">{formatPhone(e.phone)}</span>,
    },
    { key: 'city', header: t('auth.city', 'City'), cell: (e) => e.city ?? '—' },
    {
      key: 'views',
      header: t('admin.views30Short', 'Views (30d)'),
      align: 'right',
      cell: (e) => <span className="tabular">{e.views30d}</span>,
    },
    {
      key: 'contacts',
      header: t('admin.contacts30Short', 'Contacts (30d)'),
      align: 'right',
      cell: (e) => <span className="tabular">{e.contactClicks30d}</span>,
    },
    {
      key: 'status',
      header: t('dash.status', 'Status'),
      cell: (e) => (
        <>
          <StatusBadge status={e.status} label={t(`rstatus.${e.status}`)} />
          {e.rejectionReason && e.status !== 'pending' && (
            <p className="mt-1 max-w-56 truncate text-small text-muted">{e.rejectionReason}</p>
          )}
        </>
      ),
    },
    {
      key: 'created',
      header: t('admin.submitted', 'Submitted'),
      cell: (e) => <span className="text-muted">{fmtDate(e.createdAt)}</span>,
    },
    {
      key: 'act',
      header: <span className="sr-only">{t('dash.actions', 'Actions')}</span>,
      align: 'right',
      cell: (e) => actions('electricians', e.id, e.fullName, e.status),
    },
  ];

  const list = kind === 'shops' ? shops : els;
  return (
    <>
      {mode === 'approvals' ? (
        <PageHeader
          title={title}
          sub={t(
            'admin.approvalsSub',
            'Review new shops and electricians before they appear publicly.',
          )}
        />
      ) : (
        <>
          <PageHeader
            title={title}
            sub={
              mode === 'shops'
                ? t('admin.shopsSub', 'Every shop, its items and its status.')
                : t('admin.electriciansSub', 'Every electrician and their status.')
            }
            actions={
              <Button icon={<Plus {...ic} />} onClick={() => setAdding(true)}>
                {mode === 'shops'
                  ? t('admin.addShop', 'Add shop')
                  : t('admin.addElectrician', 'Add electrician')}
              </Button>
            }
          />
          {mode === 'shops' ? <ShopStatsRow /> : <ElectricianStatsRow />}
        </>
      )}
      {mode === 'approvals' && (
        <Tabs
          label={t('admin.approvalType', 'Account type')}
          value={kind}
          onChange={setKind}
          tabs={[
            { value: 'shops', label: t('admin.shops', 'Shops'), count: dash.data?.pending.shops },
            {
              value: 'electricians',
              label: t('admin.electricians', 'Electricians'),
              count: dash.data?.pending.electricians,
            },
          ]}
        />
      )}
      <div className="my-4 flex flex-wrap items-center gap-3">
        <div className="w-44">
          <Select
            aria-label={t('dash.filterStatus', 'Filter by status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            options={statusOpts}
          />
        </div>
        <SearchBox
          value={q}
          onChange={setQ}
          label={t('admin.searchNamePhone', 'Search name or phone')}
        />
      </div>
      {list.isLoading || (list.isFetching && !list.data) ? (
        <Skeleton className="h-64 w-full" />
      ) : list.isError || !list.data ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => void list.refetch()} />
      ) : (
        <>
          {kind === 'shops' ? (
            <DataTable
              columns={shopCols}
              rows={shops.data?.items ?? []}
              rowKey={(r) => r.id}
              empty={
                <EmptyState
                  title={t('admin.queueEmpty', 'Nothing here')}
                  body={t('admin.queueEmptyBody', 'No accounts match this filter.')}
                />
              }
            />
          ) : (
            <DataTable
              columns={elCols}
              rows={els.data?.items ?? []}
              rowKey={(r) => r.id}
              empty={
                <EmptyState
                  title={t('admin.queueEmpty', 'Nothing here')}
                  body={t('admin.queueEmptyBody', 'No accounts match this filter.')}
                />
              }
            />
          )}
          <div className="mt-6">
            <Pagination page={page} totalPages={list.data.meta.totalPages} onChange={setPage} />
          </div>
        </>
      )}
      {kind === 'shops' ? (
        <ShopDrawer id={open} onClose={() => setOpen(null)} actions={actions} />
      ) : (
        <ElectricianDrawer id={open} onClose={() => setOpen(null)} actions={actions} />
      )}
      {modal}
      {adding && mode !== 'approvals' && (
        <AddProviderModal
          kind={mode}
          onClose={() => setAdding(false)}
          onCreated={(id) => {
            setAdding(false);
            setOpen(id);
          }}
        />
      )}
    </>
  );
}

function StatsGrid({
  loading,
  items,
}: {
  loading: boolean;
  items: [string, number | undefined][];
}) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {items.map(([label, n]) => (
        <Stat
          key={label}
          label={label}
          value={
            loading ? <Skeleton className="h-8 w-12" /> : <span className="tabular">{n ?? 0}</span>
          }
        />
      ))}
    </div>
  );
}

function ShopStatsRow() {
  const { t } = useTranslation();
  const s = useAdminShopStatsQuery();
  const d = s.data;
  return (
    <StatsGrid
      loading={s.isLoading}
      items={[
        [t('admin.totalShops', 'Total shops'), d?.total],
        [t('rstatus.approved'), d?.approved],
        [t('rstatus.pending'), d?.pending],
        [t('rstatus.suspended'), d?.suspended],
        [t('rstatus.rejected'), d?.rejected],
        [t('admin.products', 'Products'), d?.products],
        [t('pstatus.published'), d?.publishedProducts],
        [t('pstatus.hidden'), d?.hiddenProducts],
        [t('admin.views30d', 'Product views (30 days)'), d?.views30d],
        [t('admin.contacts30d', 'Contact clicks (30 days)'), d?.contactClicks30d],
      ]}
    />
  );
}

function ElectricianStatsRow() {
  const { t } = useTranslation();
  const s = useAdminElectricianStatsQuery();
  const d = s.data;
  return (
    <StatsGrid
      loading={s.isLoading}
      items={[
        [t('admin.totalElectricians', 'Total electricians'), d?.total],
        [t('rstatus.approved'), d?.approved],
        [t('rstatus.pending'), d?.pending],
        [t('rstatus.suspended'), d?.suspended],
        [t('rstatus.rejected'), d?.rejected],
        [t('admin.availableNow', 'Available now'), d?.available],
        [t('admin.withSkills', 'With skills listed'), d?.withSkills],
        [t('admin.elViews30d', 'Profile views (30 days)'), d?.views30d],
        [t('admin.contacts30d', 'Contact clicks (30 days)'), d?.contactClicks30d],
      ]}
    />
  );
}

type ProviderForm = Record<
  | 'fullName'
  | 'phone'
  | 'password'
  | 'email'
  | 'telegramUsername'
  | 'address'
  | 'shopName'
  | 'city'
  | 'description'
  | 'headline',
  string
>;

/** Super admin creates a shop or electrician account; it is approved straight away. */
function AddProviderModal({
  kind,
  onClose,
  onCreated,
}: {
  kind: ReviewKind;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [createShop, shopState] = useCreateShopMutation();
  const [createEl, elState] = useCreateElectricianMutation();
  const [v, setV] = useState<ProviderForm>({
    fullName: '',
    phone: '',
    password: '',
    email: '',
    telegramUsername: '',
    address: '',
    shopName: '',
    city: '',
    description: '',
    headline: '',
  });
  const [touched, setTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const isShop = kind === 'shops';

  const errs: Partial<Record<keyof ProviderForm, string>> = {};
  if (v.fullName.trim().length < 2) errs.fullName = t('admin.errName', 'Enter a full name');
  if (v.phone.replace(/\D/g, '').length < 9)
    errs.phone = t('admin.errPhone', 'Enter a valid phone number');
  if (v.password.length < 8) errs.password = t('admin.errPassword', 'At least 8 characters');
  if (isShop && v.shopName.trim().length < 2)
    errs.shopName = t('admin.errShopName', 'Enter the shop name');
  if (isShop && v.city.trim().length < 2) errs.city = t('admin.errCity', 'Enter the city');
  const bad = Object.keys(errs).length > 0;
  const err = (k: keyof ProviderForm) => (touched ? errs[k] : undefined);

  const submit = async () => {
    setTouched(true);
    setServerError(null);
    if (bad) return;
    const opt = (s: string) => s.trim() || undefined;
    const base = {
      fullName: v.fullName.trim(),
      phone: v.phone.trim(),
      password: v.password,
      email: opt(v.email),
      telegramUsername: opt(v.telegramUsername),
      address: opt(v.address),
    };
    try {
      const created = isShop
        ? await createShop({
            ...base,
            shopName: v.shopName.trim(),
            city: v.city.trim(),
            description: opt(v.description),
          } satisfies NewShopAccount).unwrap()
        : await createEl({
            ...base,
            city: opt(v.city),
            headline: opt(v.headline),
          } satisfies NewElectricianAccount).unwrap();
      toast(
        isShop
          ? t('admin.shopCreated', 'Shop created')
          : t('admin.electricianCreated', 'Electrician created'),
        'success',
      );
      onCreated(created.id);
    } catch (e) {
      setServerError(errorMessage(e));
    }
  };

  const field = (
    k: keyof ProviderForm,
    label: string,
    opts: { type?: string; optional?: boolean; placeholder?: string } = {},
  ) => (
    <FormField label={label} error={err(k)} optional={opts.optional}>
      {(p) => (
        <Input
          {...p}
          type={opts.type ?? 'text'}
          placeholder={opts.placeholder}
          value={v[k]}
          onChange={(e) => setV((o) => ({ ...o, [k]: e.target.value }))}
        />
      )}
    </FormField>
  );

  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      title={isShop ? t('admin.addShop', 'Add shop') : t('admin.addElectrician', 'Add electrician')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button loading={shopState.isLoading || elState.isLoading} onClick={() => void submit()}>
            {t('common.create', 'Create')}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {isShop && field('shopName', t('admin.shopName', 'Shop name'))}
        {field('city', t('auth.city', 'City'), { optional: !isShop })}
        {field(
          'fullName',
          isShop ? t('admin.ownerName', 'Owner full name') : t('admin.fullName', 'Full name'),
        )}
        {field('phone', t('admin.phone', 'Phone'), { type: 'tel', placeholder: '0911 22 33 44' })}
        {field('password', t('admin.password', 'Password'), { type: 'password' })}
        {field('email', t('admin.email', 'Email'), { type: 'email', optional: true })}
        {field('telegramUsername', t('admin.telegram', 'Telegram'), {
          optional: true,
          placeholder: '@username',
        })}
        {field('address', t('admin.address', 'Address'), { optional: true })}
        {isShop
          ? field('description', t('admin.description', 'Description'), { optional: true })
          : field('headline', t('admin.headline', 'Headline'), {
              optional: true,
              placeholder: 'Residential wiring',
            })}
        <button type="submit" hidden />
        <p className="text-small text-muted sm:col-span-2">
          {t(
            'admin.addNote',
            'The account is approved right away and can sign in with this phone and password.',
          )}
        </p>
        {serverError && (
          <p role="alert" className="text-small text-danger sm:col-span-2">
            {serverError}
          </p>
        )}
      </form>
    </Modal>
  );
}

type Actions = ReturnType<typeof useReviewAction>['actions'];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-3 py-1.5 text-body">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children || '—'}</dd>
    </div>
  );
}

function ShopDrawer({
  id,
  onClose,
  actions,
}: {
  id: string | null;
  onClose: () => void;
  actions: Actions;
}) {
  const { t } = useTranslation();
  const q = useAdminShopQuery(id ?? '', { skip: !id });
  const [page, setPage] = usePageFor(id ?? '');
  const [pStatus, setPStatus] = useState<ProductStatus | 'all'>('all');
  const products = useAdminShopProductsQuery(
    { id: id ?? '', page, status: pStatus === 'all' ? undefined : pStatus },
    { skip: !id },
  );
  const hide = useHideFlow();
  const s = q.data;
  return (
    <Modal
      width={1100}
      open={Boolean(id)}
      onClose={onClose}
      title={s?.name ?? t('admin.shop', 'Shop')}
      footer={s && actions('shops', s.id, s.name, s.status)}
    >
      {!s ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <Avatar src={cloudinaryThumb(s.logoUrl, 120)} name={s.name} size={48} />
              <StatusBadge status={s.status} label={t(`rstatus.${s.status}`)} />
              {s.status === 'approved' && (
                <Link to={`/shops/${s.slug}`} className="text-small text-link hover:underline">
                  {t('dash.viewPublic', 'View public page')}
                </Link>
              )}
            </div>
            {s.rejectionReason && s.status !== 'pending' && (
              <p className="rounded-control bg-danger-tint px-3 py-2 text-small text-ink">
                {s.rejectionReason}
              </p>
            )}
            <section>
              <h3 className="mb-2 text-label text-ink">
                {t('admin.ownerContact', 'Owner contact')}
              </h3>
              <dl>
                <Field label={t('auth.fullName', 'Full name')}>{s.owner.fullName}</Field>
                <Field label={t('admin.phone', 'Phone')}>
                  <a href={`tel:${s.owner.phone}`} className="tabular text-link hover:underline">
                    {formatPhone(s.owner.phone)}
                  </a>
                </Field>
                <Field label={t('account.email', 'Email')}>{s.owner.email}</Field>
                <Field label="Telegram">
                  {s.owner.telegramUsername && `@${s.owner.telegramUsername}`}
                </Field>
                <Field label={t('account.address', 'Address')}>{s.owner.address}</Field>
                <Field label={t('auth.city', 'City')}>{s.city}</Field>
                <Field label={t('admin.submitted', 'Submitted')}>{fmtDate(s.createdAt)}</Field>
              </dl>
            </section>
            <section>
              <h3 className="mb-2 text-label text-ink">{t('admin.last30', 'Last 30 days')}</h3>
              <div className="grid grid-cols-3 gap-4">
                <Stat
                  label={t('dash.statViews', 'Product views')}
                  value={<span className="tabular">{s.stats.totals.views}</span>}
                />
                <Stat
                  label={t('dash.statClicks', 'Contact reveals')}
                  value={<span className="tabular">{s.stats.totals.contactClicks}</span>}
                />
                <Stat
                  label={t('dash.statShopViews', 'Shop page views')}
                  value={<span className="tabular">{s.stats.totals.shopViews}</span>}
                />
              </div>
            </section>
          </div>
          <section className="min-w-0 lg:border-l lg:border-line lg:pl-8">
            <h3 className="mb-2 text-label text-ink">
              {t('admin.products', 'Products')}{' '}
              <span className="text-muted tabular">
                ({t('pstatus.published')} {s.productCounts.published} · {t('pstatus.hidden')}{' '}
                {s.productCounts.hidden})
              </span>
            </h3>
            <div className="mb-2 w-44">
              <Select
                aria-label={t('dash.filterStatus', 'Filter by status')}
                value={pStatus}
                onChange={(e) => {
                  setPStatus(e.target.value as ProductStatus | 'all');
                  setPage(1);
                }}
                options={[
                  { value: 'all', label: t('dash.all', 'All') },
                  ...(['published', 'draft', 'hidden', 'archived'] as const).map((v) => ({
                    value: v,
                    label: t(`pstatus.${v}`),
                  })),
                ]}
              />
            </div>
            {!products.data ? (
              <Skeleton className="h-32 w-full" />
            ) : products.data.items.length === 0 ? (
              <p className="text-small text-muted">{t('dash.noProducts', 'No products yet')}</p>
            ) : (
              <ul className="divide-y divide-line">
                {products.data.items.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 py-2">
                    <div className="size-14 shrink-0 overflow-hidden rounded-control bg-canvas">
                      {p.coverImage && (
                        <img
                          src={cloudinaryThumb(p.coverImage, 112)}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body text-ink">{p.title}</p>
                      <p className="text-small text-muted">
                        <span className="tabular">{formatPrice(Number(p.price), p.currency)}</span>{' '}
                        · <StatusBadge status={p.status} label={t(`pstatus.${p.status}`)} /> ·{' '}
                        {t('dash.viewsN', { defaultValue: '{{n}} views', n: p.viewCount })}
                      </p>
                    </div>
                    {hide.button(p)}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Pagination
                page={page}
                totalPages={products.data?.meta.totalPages ?? 1}
                onChange={setPage}
              />
            </div>
          </section>
        </div>
      )}
      {hide.modal}
    </Modal>
  );
}

function ElectricianDrawer({
  id,
  onClose,
  actions,
}: {
  id: string | null;
  onClose: () => void;
  actions: Actions;
}) {
  const { t } = useTranslation();
  const q = useAdminElectricianQuery(id ?? '', { skip: !id });
  const e = q.data;
  return (
    <Modal
      width={960}
      open={Boolean(id)}
      onClose={onClose}
      title={e?.fullName ?? t('admin.electrician', 'Electrician')}
      footer={e && actions('electricians', e.id, e.fullName, e.status)}
    >
      {!e ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[380px_minmax(0,1fr)]">
          <div className="flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <Avatar src={cloudinaryThumb(e.avatarUrl, 120)} name={e.fullName} size={56} />
              <div>
                <p className="text-body text-ink">{e.headline ?? '—'}</p>
                <StatusBadge status={e.status} label={t(`rstatus.${e.status}`)} />
              </div>
            </div>
            {e.rejectionReason && e.status !== 'pending' && (
              <p className="rounded-control bg-danger-tint px-3 py-2 text-small text-ink">
                {e.rejectionReason}
              </p>
            )}
            <dl>
              <Field label={t('admin.phone', 'Phone')}>
                <a href={`tel:${e.phone}`} className="tabular text-link hover:underline">
                  {formatPhone(e.phone)}
                </a>
              </Field>
              <Field label={t('account.email', 'Email')}>{e.email}</Field>
              <Field label="Telegram">{e.telegramUsername && `@${e.telegramUsername}`}</Field>
              <Field label={t('auth.city', 'City')}>{e.city}</Field>
              <Field label={t('el.serviceArea', 'Service area')}>{e.serviceArea}</Field>
              <Field label={t('el.years', 'Years of experience')}>{e.yearsExperience}</Field>
              <Field label={t('el.skills', 'Skills')}>
                {e.skills.map((s) => s.name).join(', ')}
              </Field>
              <Field label={t('admin.submitted', 'Submitted')}>{fmtDate(e.createdAt)}</Field>
            </dl>
          </div>
          <div className="flex min-w-0 flex-col gap-6 lg:border-l lg:border-line lg:pl-8">
            {!e.bio && e.portfolio.length === 0 && (
              <p className="text-small text-muted">
                {t('admin.noProfileYet', 'No bio or portfolio yet.')}
              </p>
            )}
            {e.bio && <p className="whitespace-pre-line text-body text-ink-soft">{e.bio}</p>}
            {e.portfolio.length > 0 && (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {e.portfolio.map((p) => (
                  <li
                    key={p.publicId}
                    className="aspect-square overflow-hidden rounded-control bg-canvas"
                  >
                    <img
                      src={cloudinaryThumb(p.url, 320)}
                      alt=""
                      className="size-full object-cover"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------------- Products ---------------- */
function useHideFlow() {
  const { t } = useTranslation();
  const toast = useToast();
  const [mutate, state] = useHideProductMutation();
  const [target, setTarget] = useState<AdminProduct | null>(null);
  const run = async (id: string, hide: boolean, reason?: string) => {
    try {
      await mutate({ id, hide, reason }).unwrap();
      toast(
        hide ? t('admin.hidden', 'Product hidden') : t('admin.unhidden', 'Product restored'),
        'success',
      );
      setTarget(null);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  return {
    button: (p: AdminProduct) =>
      p.status === 'hidden' ? (
        <Button size="sm" variant="secondary" onClick={() => void run(p.id, false)}>
          {t('admin.unhide', 'Unhide')}
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setTarget(p)}>
          {t('admin.hide', 'Hide')}
        </Button>
      ),
    modal: (
      <ReasonModal
        key={target?.id ?? 'none'}
        open={Boolean(target)}
        title={t('admin.hideTitle', {
          defaultValue: 'Hide “{{title}}”?',
          title: target?.title ?? '',
        })}
        confirmLabel={t('admin.hide', 'Hide')}
        loading={state.isLoading}
        onClose={() => setTarget(null)}
        onConfirm={(reason) => target && void run(target.id, true, reason)}
      />
    ),
  };
}

export function AdminProductsPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.products', 'Products'));
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [status, setStatus] = useState<'all' | ProductStatus>('all');
  const [page, setPage] = usePageFor(JSON.stringify([dq, status]));
  const list = useAdminProductsQuery({
    q: dq || undefined,
    status: status === 'all' ? undefined : status,
    page,
  });
  const hide = useHideFlow();
  const cols: Column<AdminProduct>[] = [
    {
      key: 'p',
      header: t('dash.product', 'Product'),
      cell: (p) => (
        <div className="flex items-center gap-3">
          <div className="size-10 shrink-0 overflow-hidden rounded-[6px] bg-canvas">
            {p.coverImage && (
              <img
                src={cloudinaryThumb(p.coverImage, 80)}
                alt=""
                className="size-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0">
            {p.status === 'published' ? (
              <Link
                to={`/products/${p.slug}`}
                className="block truncate font-medium text-ink hover:underline"
              >
                {p.title}
              </Link>
            ) : (
              <span className="block truncate font-medium text-ink">{p.title}</span>
            )}
            {p.hiddenReason && (
              <span className="block truncate text-small text-danger">{p.hiddenReason}</span>
            )}
          </div>
        </div>
      ),
    },
    { key: 'shop', header: t('admin.shop', 'Shop'), cell: (p) => p.shop.name },
    {
      key: 'cat',
      header: t('filters.category', 'Category'),
      cell: (p) => <span className="text-muted">{p.category.name}</span>,
    },
    {
      key: 'price',
      header: t('dash.price', 'Price'),
      align: 'right',
      cell: (p) => <span className="tabular">{formatPrice(Number(p.price), p.currency)}</span>,
    },
    {
      key: 'status',
      header: t('dash.status', 'Status'),
      cell: (p) => <StatusBadge status={p.status} label={t(`pstatus.${p.status}`)} />,
    },
    {
      key: 'act',
      header: <span className="sr-only">{t('dash.actions', 'Actions')}</span>,
      align: 'right',
      cell: (p) => hide.button(p),
    },
  ];
  return (
    <>
      <PageHeader title={t('admin.products', 'Products')} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-44">
          <Select
            aria-label={t('dash.filterStatus', 'Filter by status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as 'all' | ProductStatus)}
            options={[
              { value: 'all', label: t('dash.all', 'All') },
              ...(['published', 'draft', 'archived', 'hidden'] as const).map((s) => ({
                value: s,
                label: t(`pstatus.${s}`),
              })),
            ]}
          />
        </div>
        <SearchBox value={q} onChange={setQ} label={t('admin.searchProducts', 'Search products')} />
      </div>
      <Loadable q={list}>
        {(d) => (
          <>
            <DataTable
              columns={cols}
              rows={d.items}
              rowKey={(r) => r.id}
              empty={<EmptyState title={t('dash.noMatch', 'No products match')} />}
            />
            <div className="mt-6">
              <Pagination page={page} totalPages={d.meta.totalPages} onChange={setPage} />
            </div>
          </>
        )}
      </Loadable>
      {hide.modal}
    </>
  );
}

/* ---------------- Users ---------------- */
export function UsersPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.users', 'Users'));
  const toast = useToast();
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const [role, setRole] = useState<'all' | Role>('all');
  const [active, setActive] = useState<'all' | 'true' | 'false'>('all');
  const [page, setPage] = usePageFor(JSON.stringify([dq, role, active]));
  const list = useAdminUsersQuery({
    q: dq || undefined,
    role: role === 'all' ? undefined : role,
    active: active === 'all' ? undefined : active === 'true',
    page,
  });
  const [setUserActive] = useSetUserActiveMutation();
  const cols: Column<AdminUser>[] = [
    {
      key: 'u',
      header: t('admin.user', 'User'),
      cell: (u) => (
        <>
          <span className="block font-medium text-ink">{u.fullName}</span>
          <span className="block text-small text-muted tabular">{formatPhone(u.phone)}</span>
        </>
      ),
    },
    {
      key: 'role',
      header: t('admin.role', 'Role'),
      cell: (u) => <Badge>{t(`role.${u.role}`)}</Badge>,
    },
    { key: 'city', header: t('auth.city', 'City'), cell: (u) => u.city ?? '—' },
    {
      key: 'joined',
      header: t('admin.joined', 'Joined'),
      cell: (u) => <span className="text-muted">{fmtDate(u.createdAt)}</span>,
    },
    {
      key: 'last',
      header: t('admin.lastLogin', 'Last sign-in'),
      cell: (u) => <span className="text-muted">{fmtDate(u.lastLoginAt)}</span>,
    },
    {
      key: 'active',
      header: t('admin.active', 'Active'),
      cell: (u) =>
        u.role === 'super_admin' ? (
          <span className="text-muted">—</span>
        ) : (
          <Switch
            checked={u.isActive}
            label={
              <span className="sr-only">
                {t('admin.activeFor', { defaultValue: '{{name}} active', name: u.fullName })}
              </span>
            }
            onChange={(v) =>
              void setUserActive({ id: u.id, isActive: v })
                .unwrap()
                .then(() =>
                  toast(
                    v
                      ? t('admin.activated', 'Account activated')
                      : t('admin.deactivated', 'Account deactivated'),
                    'success',
                  ),
                )
                .catch((e: unknown) => toast(errorMessage(e), 'danger'))
            }
          />
        ),
    },
  ];
  return (
    <>
      <PageHeader title={t('admin.users', 'Users')} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-44">
          <Select
            aria-label={t('admin.role', 'Role')}
            value={role}
            onChange={(e) => setRole(e.target.value as 'all' | Role)}
            options={[
              { value: 'all', label: t('admin.allRoles', 'All roles') },
              ...(['customer', 'shop', 'electrician', 'super_admin'] as const).map((r) => ({
                value: r,
                label: t(`role.${r}`),
              })),
            ]}
          />
        </div>
        <div className="w-40">
          <Select
            aria-label={t('admin.active', 'Active')}
            value={active}
            onChange={(e) => setActive(e.target.value as 'all' | 'true' | 'false')}
            options={[
              { value: 'all', label: t('admin.anyState', 'Any state') },
              { value: 'true', label: t('admin.activeOnly', 'Active') },
              { value: 'false', label: t('admin.inactiveOnly', 'Inactive') },
            ]}
          />
        </div>
        <SearchBox
          value={q}
          onChange={setQ}
          label={t('admin.searchNamePhone', 'Search name or phone')}
        />
      </div>
      <Loadable q={list}>
        {(d) => (
          <>
            <DataTable
              columns={cols}
              rows={d.items}
              rowKey={(r) => r.id}
              empty={<EmptyState title={t('admin.noUsers', 'No users match')} />}
            />
            <div className="mt-6">
              <Pagination page={page} totalPages={d.meta.totalPages} onChange={setPage} />
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}

/* ---------------- Categories ---------------- */
function NameModal({
  open,
  title,
  initial,
  onClose,
  onSave,
  loading,
}: {
  open: boolean;
  title: string;
  initial: string;
  onClose: () => void;
  onSave: (n: string) => void;
  loading?: boolean;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial);
  const [touched, setTouched] = useState(false);
  const bad = name.trim().length < 2;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button
            loading={loading}
            onClick={() => {
              setTouched(true);
              if (!bad) onSave(name.trim());
            }}
          >
            {t('common.save', 'Save')}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (!bad) onSave(name.trim());
        }}
      >
        <label className="mb-1.5 block text-label text-ink" htmlFor="name-modal">
          {t('admin.name', 'Name')}
        </label>
        <Input
          id="name-modal"
          autoFocus
          value={name}
          invalid={touched && bad}
          onChange={(e) => setName(e.target.value)}
          aria-describedby={touched && bad ? 'name-modal-err' : undefined}
        />
        {touched && bad && (
          <p id="name-modal-err" className="mt-1.5 text-small text-danger">
            {t('admin.nameRequired', 'Enter at least 2 characters')}
          </p>
        )}
      </form>
    </Modal>
  );
}

/** Thumbnail that opens a file picker; shows the icon when there is no image. */
function ImagePicker({
  url,
  icon: Icon,
  name,
  onUpload,
  onClear,
}: {
  url: string | null;
  icon: LucideIcon;
  name: string;
  onUpload: (file: File) => Promise<unknown>;
  onClear: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const go = async (p: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await p();
      toast(t('dash.saved', 'Changes saved'), 'success');
    } catch (e) {
      toast(errorMessage(e), 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex shrink-0 items-center">
      <label
        title={t('admin.changeImage', 'Change image')}
        className="relative block h-10 w-14 cursor-pointer overflow-hidden rounded-control border border-line brand-tint text-volt-ink focus-within:ring-2 focus-within:ring-volt"
      >
        {url ? (
          <img src={cloudinaryThumb(url, 120)} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center">
            <Icon size={18} strokeWidth={1.75} aria-hidden />
          </span>
        )}
        {busy && <span className="skeleton absolute inset-0" />}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          aria-label={t('admin.uploadImageFor', {
            defaultValue: 'Upload image for {{name}}',
            name,
          })}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void go(() => onUpload(file));
          }}
        />
      </label>
      {url && (
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          aria-label={t('admin.removeImageFor', {
            defaultValue: 'Remove image for {{name}}',
            name,
          })}
          onClick={() => void go(onClear)}
        >
          <ImageOff {...ic} />
        </Button>
      )}
    </div>
  );
}

/** Delete with confirmation; the API deactivates instead when the item is in use. */
function useDeleteFlow(
  del: (id: number) => { unwrap: () => Promise<{ deleted: boolean; deactivated: boolean }> },
  loading: boolean,
) {
  const { t } = useTranslation();
  const toast = useToast();
  const [target, setTarget] = useState<{ id: number; name: string } | null>(null);
  const dialog = target && (
    <ConfirmDialog
      open
      danger
      loading={loading}
      title={t('admin.deleteTitle', { defaultValue: 'Delete {{name}}?', name: target.name })}
      body={t(
        'admin.deleteBody',
        'This cannot be undone. If it is still in use, it will be deactivated instead.',
      )}
      confirmLabel={t('admin.delete', 'Delete')}
      cancelLabel={t('common.cancel', 'Cancel')}
      onClose={() => setTarget(null)}
      onConfirm={async () => {
        try {
          const r = await del(target.id).unwrap();
          toast(
            r.deleted
              ? t('admin.deleted', 'Deleted')
              : t('admin.deactivatedInUse', 'In use, so it was deactivated instead'),
            'success',
          );
          setTarget(null);
        } catch (e) {
          toast(errorMessage(e), 'danger');
        }
      }}
    />
  );
  return { ask: setTarget, dialog };
}

export function CategoriesPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.categories', 'Categories'));
  const toast = useToast();
  const q = useAdminCategoriesQuery();
  const [save, saving] = useSaveCategoryMutation();
  const [delCat, delCatState] = useDeleteCategoryMutation();
  const [setImg] = useSetCategoryImageMutation();
  const [clearImg] = useClearCategoryImageMutation();
  const remove = useDeleteFlow(delCat, delCatState.isLoading);
  const [edit, setEdit] = useState<{ id?: number; parentId: number | null; name: string } | null>(
    null,
  );
  const tree = useMemo(() => {
    const all = [...(q.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return all
      .filter((c) => c.parentId == null)
      .map((p) => ({ ...p, children: all.filter((c) => c.parentId === p.id) }));
  }, [q.data]);
  const run = async (
    id: number | undefined,
    body: Parameters<typeof save>[0]['body'],
    msg = t('dash.saved', 'Changes saved'),
  ) => {
    try {
      await save({ id, body }).unwrap();
      toast(msg, 'success');
      setEdit(null);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  // Swap sortOrder with the neighbour; renumber the siblings so equal values can't stall it.
  const move = async (list: AdminCategory[], i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j]!, next[i]!];
    try {
      await Promise.all(
        next.map((c, k) =>
          c.sortOrder !== k + 1 ? save({ id: c.id, body: { sortOrder: k + 1 } }).unwrap() : null,
        ),
      );
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  const row = (c: AdminCategory, list: AdminCategory[], i: number, child: boolean) => (
    <div className={`flex items-center gap-2 py-2 ${child ? 'pl-8' : ''}`}>
      {!child && (
        <ImagePicker
          url={c.imageUrl}
          icon={categoryIcon(c.icon)}
          name={c.name}
          onUpload={(file) => setImg({ id: c.id, file }).unwrap()}
          onClear={() => clearImg(c.id).unwrap()}
        />
      )}
      <span
        className={`min-w-0 flex-1 truncate ${child ? 'text-body text-ink-soft' : 'font-medium text-ink'} ${c.isActive ? '' : 'line-through opacity-60'}`}
      >
        {c.name}
      </span>
      {!c.isActive && <Badge>{t('admin.inactiveOnly', 'Inactive')}</Badge>}
      <Button
        size="sm"
        variant="ghost"
        aria-label={t('admin.moveUp', { defaultValue: 'Move {{name}} up', name: c.name })}
        disabled={i === 0}
        onClick={() => void move(list, i, -1)}
      >
        <ArrowUp {...ic} />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={t('admin.moveDown', { defaultValue: 'Move {{name}} down', name: c.name })}
        disabled={i === list.length - 1}
        onClick={() => void move(list, i, 1)}
      >
        <ArrowDown {...ic} />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setEdit({ id: c.id, parentId: c.parentId, name: c.name })}
      >
        {t('admin.rename', 'Rename')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => void run(c.id, { isActive: !c.isActive })}>
        {c.isActive ? t('admin.deactivate', 'Deactivate') : t('admin.activate', 'Activate')}
      </Button>
      <Button
        size="sm"
        variant="ghost"
        className="text-danger"
        aria-label={t('admin.deleteNamed', { defaultValue: 'Delete {{name}}', name: c.name })}
        onClick={() => remove.ask({ id: c.id, name: c.name })}
      >
        <Trash2 {...ic} />
      </Button>
    </div>
  );
  return (
    <>
      <PageHeader
        title={t('admin.categories', 'Categories')}
        sub={t('admin.categoriesSub', 'Two levels: top categories and their sub-categories.')}
        actions={
          <Button icon={<Plus {...ic} />} onClick={() => setEdit({ parentId: null, name: '' })}>
            {t('admin.addCategory', 'Add category')}
          </Button>
        }
      />
      <Loadable q={q}>
        {() => (
          <ul className="max-w-3xl divide-y divide-line border-y border-line">
            {tree.map((p, i) => (
              <li key={p.id} className="py-1">
                {row(p, tree, i, false)}
                {p.children.map((c, k) => (
                  <div key={c.id}>{row(c, p.children, k, true)}</div>
                ))}
                <div className="pl-8">
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Plus {...ic} />}
                    onClick={() => setEdit({ parentId: p.id, name: '' })}
                  >
                    {t('admin.addSub', 'Add sub-category')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      {edit && (
        <NameModal
          open
          title={
            edit.id
              ? t('admin.renameCategory', 'Rename category')
              : edit.parentId
                ? t('admin.addSub', 'Add sub-category')
                : t('admin.addCategory', 'Add category')
          }
          initial={edit.name}
          loading={saving.isLoading}
          onClose={() => setEdit(null)}
          onSave={(name) =>
            void run(edit.id, edit.id ? { name } : { name, parentId: edit.parentId })
          }
        />
      )}
      {remove.dialog}
    </>
  );
}

/* ---------------- Skills ---------------- */
export function SkillsPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.skills', 'Skills'));
  const toast = useToast();
  const q = useAdminSkillsQuery();
  const [save, saving] = useSaveSkillMutation();
  const [delSkill, delSkillState] = useDeleteSkillMutation();
  const [setImg] = useSetSkillImageMutation();
  const [clearImg] = useClearSkillImageMutation();
  const remove = useDeleteFlow(delSkill, delSkillState.isLoading);
  const [edit, setEdit] = useState<{ id?: number; name: string } | null>(null);
  const run = async (id: number | undefined, body: { name?: string; isActive?: boolean }) => {
    try {
      await save({ id, body }).unwrap();
      toast(t('dash.saved', 'Changes saved'), 'success');
      setEdit(null);
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  return (
    <>
      <PageHeader
        title={t('admin.skills', 'Skills')}
        actions={
          <Button icon={<Plus {...ic} />} onClick={() => setEdit({ name: '' })}>
            {t('admin.addSkill', 'Add skill')}
          </Button>
        }
      />
      <Loadable q={q}>
        {(skills) => (
          <ul className="max-w-2xl divide-y divide-line border-y border-line">
            {skills.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2">
                <ImagePicker
                  url={s.imageUrl}
                  icon={skillIcon(s.slug)}
                  name={s.name}
                  onUpload={(file) => setImg({ id: s.id, file }).unwrap()}
                  onClear={() => clearImg(s.id).unwrap()}
                />
                <span
                  className={`min-w-0 flex-1 truncate text-ink ${s.isActive ? '' : 'line-through opacity-60'}`}
                >
                  {s.name}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setEdit({ id: s.id, name: s.name })}
                >
                  {t('admin.rename', 'Rename')}
                </Button>
                <Switch
                  checked={s.isActive}
                  label={
                    <span className="sr-only">
                      {t('admin.activeFor', { defaultValue: '{{name}} active', name: s.name })}
                    </span>
                  }
                  onChange={(v) => void run(s.id, { isActive: v })}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  aria-label={t('admin.deleteNamed', {
                    defaultValue: 'Delete {{name}}',
                    name: s.name,
                  })}
                  onClick={() => remove.ask({ id: s.id, name: s.name })}
                >
                  <Trash2 {...ic} />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Loadable>
      {edit && (
        <NameModal
          open
          title={
            edit.id ? t('admin.renameSkill', 'Rename skill') : t('admin.addSkill', 'Add skill')
          }
          initial={edit.name}
          loading={saving.isLoading}
          onClose={() => setEdit(null)}
          onSave={(name) => void run(edit.id, { name })}
        />
      )}
      {remove.dialog}
    </>
  );
}

/* ---------------- Audit ---------------- */
export function AuditPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('admin.audit', 'Audit log'));
  const [entity, setEntity] = useState('all');
  const [page, setPage] = usePageFor(JSON.stringify([entity]));
  const list = useAuditQuery({ entity: entity === 'all' ? undefined : entity, page });
  const cols: Column<AuditEntry>[] = [
    {
      key: 'when',
      header: t('admin.when', 'When'),
      cell: (a) => (
        <span className="whitespace-nowrap text-muted tabular">
          {new Date(a.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'actor',
      header: t('admin.actor', 'By'),
      cell: (a) => a.actor?.fullName ?? t('admin.system', 'System'),
    },
    {
      key: 'action',
      header: t('admin.action', 'Action'),
      cell: (a) => <code className="text-small">{a.action}</code>,
    },
    {
      key: 'entity',
      header: t('admin.entity', 'Target'),
      cell: (a) => <span className="text-muted">{a.entity}</span>,
    },
    {
      key: 'meta',
      header: t('admin.details', 'Details'),
      cell: (a) => (
        <span
          className="block max-w-80 truncate text-small text-muted"
          title={a.meta ? JSON.stringify(a.meta) : undefined}
        >
          {a.meta
            ? Object.entries(a.meta)
                .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
                .join(' · ')
            : '—'}
        </span>
      ),
    },
  ];
  return (
    <>
      <PageHeader title={t('admin.audit', 'Audit log')} />
      <div className="mb-4 w-48">
        <Select
          aria-label={t('admin.entity', 'Target')}
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
          options={[
            { value: 'all', label: t('admin.allTargets', 'All targets') },
            ...['shop', 'electrician', 'product', 'user', 'category', 'skill'].map((v) => ({
              value: v,
              label: v,
            })),
          ]}
        />
      </div>
      <Loadable q={list}>
        {(d) => (
          <>
            <DataTable
              columns={cols}
              rows={d.items}
              rowKey={(r) => String(r.id)}
              empty={<EmptyState title={t('admin.noAudit', 'No entries yet')} />}
            />
            <div className="mt-6">
              <Pagination page={page} totalPages={d.meta.totalPages} onChange={setPage} />
            </div>
          </>
        )}
      </Loadable>
    </>
  );
}
