import { Camera, Loader2, MoreHorizontal, Package, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { useToast } from '@/app/toast';
import { BarList, LineChart } from '@/components/charts';
import {
  Button,
  buttonClass,
  ConfirmDialog,
  DataTable,
  Dropdown,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Pagination,
  Segmented,
  Skeleton,
  Stat,
  StatusBadge,
  Tabs,
  Textarea,
  type Column,
} from '@/components/ui';
import {
  upload,
  useDeleteProductMutation,
  useMyShopQuery,
  useOwnProductsQuery,
  useShopStatsQuery,
  useUpdateProductMutation,
  useUpdateShopMutation,
} from '@/features/dashboard/api';
import { PageHeader, fmtDate, useReviewStatus } from '@/features/dashboard/common';
import type { OwnProductRow, ProductStatus, ShopStats } from '@/lib/dashTypes';
import { applyFieldErrors, errorMessage } from '@/lib/errors';
import { cloudinaryThumb, formatPrice, useDocumentMeta } from '@/lib/format';

const ic = { size: 16, strokeWidth: 1.75 };

function StatRow({ totals }: { totals: ShopStats['totals'] }) {
  const { t } = useTranslation();
  const items = [
    [t('dash.statProducts', 'Products'), totals.products],
    [t('dash.statViews', 'Product views'), totals.views],
    [t('dash.statClicks', 'Contact reveals'), totals.contactClicks],
    [t('dash.statShopViews', 'Shop page views'), totals.shopViews],
  ] as const;
  return (
    <div className="grid grid-cols-2 gap-y-6 lg:grid-cols-4 lg:divide-x lg:divide-line">
      {items.map(([label, v]) => (
        <div key={label} className="lg:px-6 lg:first:pl-0">
          <Stat label={label} value={<span className="tabular">{v.toLocaleString()}</span>} />
        </div>
      ))}
    </div>
  );
}

function StatsBody({ stats }: { stats: ShopStats }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-10">
      <StatRow totals={stats.totals} />
      <section>
        <h2 className="mb-3 text-h3">
          {t('dash.trend', { defaultValue: 'Last {{n}} days', n: stats.days })}
        </h2>
        <LineChart
          label={t('dash.trendLabel', 'Daily product views and contact reveals')}
          data={stats.daily}
          series={[
            {
              key: 'views',
              label: t('dash.statViews', 'Product views'),
              color: 'var(--color-ink)',
            },
            {
              key: 'contactClicks',
              label: t('dash.statClicks', 'Contact reveals'),
              color: 'var(--color-volt-deep, #b58900)',
            },
          ]}
        />
      </section>
      <section>
        <h2 className="mb-3 text-h3">{t('dash.perProduct', 'Views & contact clicks per item')}</h2>
        <BarList
          emptyLabel={t('dash.noViews', 'No views yet.')}
          items={stats.topProducts.map((p) => ({
            key: p.id,
            label: (
              <>
                {p.title}{' '}
                <span className="text-small text-muted">
                  ·{' '}
                  {t('dash.clicksN', { defaultValue: '{{n}} contact clicks', n: p.contactClicks })}
                </span>
              </>
            ),
            value: p.views,
          }))}
        />
      </section>
    </div>
  );
}

export function ShopOverviewPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('dash.overview', 'Overview'));
  const blocked = (useLocation().state as { blocked?: boolean } | null)?.blocked;
  const shop = useMyShopQuery();
  const stats = useShopStatsQuery(30);
  const { status } = useReviewStatus();
  return (
    <>
      <PageHeader
        eyebrow={t('dash.myShop', 'My shop')}
        title={shop.data?.name ?? t('dash.overview', 'Overview')}
        sub={t('dash.overviewSub', 'How your products performed in the last 30 days.')}
        actions={
          status === 'approved' && (
            <Link to="/dashboard/products/new" className={buttonClass('primary', 'md')}>
              <Plus {...ic} /> {t('dash.newProduct', 'New product')}
            </Link>
          )
        }
      />
      {blocked && (
        <p
          role="alert"
          className="mb-6 rounded-control bg-warning-tint px-3 py-2 text-small text-ink"
        >
          {t('dash.blocked', 'Adding and editing products opens once your shop is approved.')}
        </p>
      )}
      {stats.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : stats.isError || !stats.data ? (
        <ErrorState message={errorMessage(stats.error)} onRetry={stats.refetch} />
      ) : (
        <StatsBody stats={stats.data} />
      )}
    </>
  );
}

export function ShopStatsPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('dash.stats', 'Statistics'));
  const [days, setDays] = useState<'7' | '30' | '90'>('30');
  const stats = useShopStatsQuery(Number(days));
  return (
    <>
      <PageHeader
        eyebrow={t('dash.myShop', 'My shop')}
        title={t('dash.stats', 'Statistics')}
        actions={
          <div className="w-64">
            <Segmented
              label={t('dash.range', 'Date range')}
              value={days}
              onChange={setDays}
              options={(['7', '30', '90'] as const).map((d) => ({
                value: d,
                label: t('dash.days', { defaultValue: '{{n}} days', n: d }),
              }))}
            />
          </div>
        }
      />
      {stats.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : stats.isError || !stats.data ? (
        <ErrorState message={errorMessage(stats.error)} onRetry={stats.refetch} />
      ) : (
        <StatsBody stats={stats.data} />
      )}
    </>
  );
}

type Filter = 'all' | ProductStatus;

export function ShopProductsPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('dash.products', 'Products'));
  const nav = useNavigate();
  const toast = useToast();
  const { status: review } = useReviewStatus();
  const approved = review === 'approved';
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [del, setDel] = useState<OwnProductRow | null>(null);
  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);
  const shop = useMyShopQuery();
  const list = useOwnProductsQuery({
    q: debounced || undefined,
    status: filter === 'all' ? undefined : filter,
    page,
    limit: 20,
  });
  const [update] = useUpdateProductMutation();
  const [remove, removing] = useDeleteProductMutation();
  const c = shop.data?.productCounts;

  const setStatus = async (p: OwnProductRow, status: 'published' | 'archived') => {
    try {
      await update({ id: p.id, body: { status } }).unwrap();
      toast(
        status === 'published' ? t('dash.published', 'Published') : t('dash.archived', 'Archived'),
        'success',
      );
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };

  const columns: Column<OwnProductRow>[] = [
    {
      key: 'product',
      header: t('dash.product', 'Product'),
      cell: (p) => (
        <div className="flex items-center gap-3">
          <div className="size-10 shrink-0 overflow-hidden rounded-[6px] bg-canvas">
            {p.coverImage ? (
              <img
                src={cloudinaryThumb(p.coverImage, 80)}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <Package size={16} className="m-3 text-muted" />
            )}
          </div>
          <div className="min-w-0">
            <Link
              to={approved ? `/dashboard/products/${p.id}/edit` : '#'}
              className="block truncate font-medium text-ink hover:underline"
            >
              {p.title}
            </Link>
            {p.status === 'hidden' && p.hiddenReason && (
              <p className="truncate text-small text-danger">{p.hiddenReason}</p>
            )}
          </div>
        </div>
      ),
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
      key: 'views',
      header: t('dash.views', 'Views'),
      align: 'right',
      cell: (p) => <span className="tabular">{p.viewCount.toLocaleString()}</span>,
    },
    {
      key: 'updated',
      header: t('dash.updated', 'Updated'),
      cell: (p) => <span className="text-muted">{fmtDate(p.updatedAt ?? p.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">{t('dash.actions', 'Actions')}</span>,
      align: 'right',
      cell: (p) =>
        approved && (
          <Dropdown
            label={t('dash.actionsFor', { defaultValue: 'Actions for {{title}}', title: p.title })}
            trigger={<MoreHorizontal size={18} className="m-1.5 text-ink-soft" />}
            items={[
              {
                label: t('dash.edit', 'Edit'),
                onSelect: () => nav(`/dashboard/products/${p.id}/edit`),
              },
              ...(p.status === 'published'
                ? [
                    {
                      label: t('dash.archive', 'Archive'),
                      onSelect: () => void setStatus(p, 'archived'),
                    },
                  ]
                : []),
              ...(p.status === 'draft' || p.status === 'archived'
                ? [
                    {
                      label: t('dash.publish', 'Publish'),
                      onSelect: () => void setStatus(p, 'published'),
                    },
                  ]
                : []),
              { label: t('dash.delete', 'Delete'), danger: true, onSelect: () => setDel(p) },
            ]}
          />
        ),
    },
  ];

  const tabs: { value: Filter; label: string; count?: number }[] = [
    {
      value: 'all',
      label: t('dash.all', 'All'),
      count: c ? c.draft + c.published + c.archived + c.hidden : undefined,
    },
    ...(['published', 'draft', 'archived', 'hidden'] as const).map((s) => ({
      value: s,
      label: t(`pstatus.${s}`),
      count: c?.[s],
    })),
  ];

  return (
    <>
      <PageHeader
        eyebrow={t('dash.myShop', 'My shop')}
        title={t('dash.products', 'Products')}
        actions={
          approved ? (
            <Link to="/dashboard/products/new" className={buttonClass('primary', 'md')}>
              <Plus {...ic} /> {t('dash.newProduct', 'New product')}
            </Link>
          ) : (
            <Button
              disabled
              title={t(
                'dash.blocked',
                'Adding and editing products opens once your shop is approved.',
              )}
            >
              {t('dash.newProduct', 'New product')}
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-4">
        <Tabs
          label={t('dash.filterStatus', 'Filter by status')}
          tabs={tabs}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setPage(1);
          }}
        />
        <div className="max-w-sm">
          <Input
            type="search"
            aria-label={t('dash.searchProducts', 'Search your products')}
            placeholder={t('dash.searchProducts', 'Search your products')}
            leading={<Search {...ic} />}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      {list.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : list.isError || !list.data ? (
        <ErrorState message={errorMessage(list.error)} onRetry={list.refetch} />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={list.data.items}
            rowKey={(p) => p.id}
            empty={
              <EmptyState
                title={
                  debounced || filter !== 'all'
                    ? t('dash.noMatch', 'No products match')
                    : t('dash.noProducts', 'No products yet')
                }
                body={
                  debounced || filter !== 'all'
                    ? t('dash.noMatchBody', 'Try a different search or status.')
                    : t('dash.noProductsBody', 'Add your first product so customers can find it.')
                }
              />
            }
          />
          <div className="mt-6">
            <Pagination page={page} totalPages={list.data.meta.totalPages} onChange={setPage} />
          </div>
        </>
      )}
      <ConfirmDialog
        open={Boolean(del)}
        onClose={() => setDel(null)}
        danger
        loading={removing.isLoading}
        title={t('dash.deleteTitle', 'Delete this product?')}
        body={t('dash.deleteBody', {
          defaultValue: '“{{title}}” and its photos will be removed. This cannot be undone.',
          title: del?.title ?? '',
        })}
        confirmLabel={t('dash.delete', 'Delete')}
        cancelLabel={t('common.cancel', 'Cancel')}
        onConfirm={async () => {
          if (!del) return;
          try {
            await remove(del.id).unwrap();
            toast(t('dash.deleted', 'Product deleted'), 'success');
            setDel(null);
          } catch (e) {
            toast(errorMessage(e), 'danger');
          }
        }}
      />
    </>
  );
}

const shopSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least 2 characters').max(120),
  city: z.string().trim().min(2, 'Enter your city').max(80),
  description: z.string().trim().max(2000),
});
type ShopValues = z.infer<typeof shopSchema>;

function ImagePick({
  label,
  src,
  onFile,
  wide,
  busy,
}: {
  label: string;
  src: string | null;
  onFile: (f: File) => void;
  wide?: boolean;
  busy?: number | null;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div>
      <p className="mb-1.5 text-label text-ink">{label}</p>
      <button
        type="button"
        disabled={busy != null}
        onClick={() => ref.current?.click()}
        className={`relative flex items-center justify-center overflow-hidden rounded-control border border-dashed border-line bg-canvas text-muted hover:border-ink disabled:cursor-wait ${wide ? 'aspect-[3/1] w-full' : 'size-28'}`}
      >
        {src ? (
          <img
            src={cloudinaryThumb(src, wide ? 960 : 224)}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <Camera size={20} strokeWidth={1.75} />
        )}
        <span className="sr-only">{label}</span>
        {busy != null && (
          <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-surface/85 text-small font-medium tabular text-ink">
            <Loader2 size={16} className="animate-spin text-volt-ink" aria-hidden />
            {busy < 100 ? `${busy}%` : t('pf.savingCloud', 'Saving…')}
          </span>
        )}
      </button>
      <input
        ref={ref}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) onFile(f);
        }}
      />
    </div>
  );
}

export function ShopProfilePage() {
  const { t } = useTranslation();
  useDocumentMeta(t('dash.shopProfile', 'Shop profile'));
  const shop = useMyShopQuery();
  if (shop.isLoading) return <Skeleton className="h-96 w-full" />;
  if (shop.isError || !shop.data)
    return <ErrorState message={errorMessage(shop.error)} onRetry={shop.refetch} />;
  return <ShopProfileForm key={shop.data.id} shop={shop.data} />;
}

function ShopProfileForm({
  shop,
}: {
  shop: NonNullable<ReturnType<typeof useMyShopQuery>['data']>;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [save] = useUpdateShopMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const [prog, setProg] = useState<{ logo: number | null; cover: number | null }>({
    logo: null,
    cover: null,
  });
  const { register, handleSubmit, setError, formState, reset } = useForm<ShopValues>({
    resolver: zodResolver(shopSchema),
    defaultValues: { name: shop.name, city: shop.city, description: shop.description ?? '' },
  });
  const fe = formState.errors;
  const pick = (kind: 'logo' | 'cover') => async (f: File) => {
    if (f.size > 5 * 1024 * 1024)
      return toast(t('dash.imgTooBig', 'Images must be 5 MB or smaller.'), 'danger');
    setProg((p) => ({ ...p, [kind]: 0 }));
    try {
      await upload(`/shop/me/${kind}`, 'image', [f], ['MyShop', 'Me', 'Shop'], (n) =>
        setProg((p) => ({ ...p, [kind]: n })),
      );
      toast(t('dash.imgSaved', 'Image updated'), 'success');
    } catch (e) {
      toast(errorMessage(e, t('dash.uploadFailed', 'Upload failed. Please try again.')), 'danger');
    } finally {
      setProg((p) => ({ ...p, [kind]: null }));
    }
  };
  return (
    <>
      <PageHeader
        eyebrow={t('dash.myShop', 'My shop')}
        title={t('dash.shopProfile', 'Shop profile')}
        sub={
          shop.status === 'approved' ? (
            <Link to={`/shops/${shop.slug}`} className="text-link hover:underline">
              {t('dash.viewPublic', 'View public page')}
            </Link>
          ) : (
            t(
              'dash.shopProfileSub',
              'Saving changes sends your shop for review again if it was rejected.',
            )
          )
        }
      />
      <div className="flex max-w-2xl flex-col gap-6">
        <ImagePick
          label={t('dash.cover', 'Cover image')}
          src={shop.coverUrl}
          wide
          busy={prog.cover}
          onFile={(f) => void pick('cover')(f)}
        />
        <ImagePick
          label={t('dash.logo', 'Logo')}
          src={shop.logoUrl}
          busy={prog.logo}
          onFile={(f) => void pick('logo')(f)}
        />
        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={handleSubmit(async (v) => {
            setBanner(null);
            try {
              const s = await save({
                name: v.name,
                city: v.city,
                description: v.description || null,
              }).unwrap();
              reset({ name: s.name, city: s.city, description: s.description ?? '' });
              toast(t('dash.saved', 'Changes saved'), 'success');
            } catch (e) {
              setBanner(applyFieldErrors(e, setError, ['name', 'city', 'description']));
            }
          })}
        >
          {banner && (
            <p
              role="alert"
              className="rounded-control bg-danger-tint px-3 py-2 text-small text-danger"
            >
              {banner}
            </p>
          )}
          <FormField label={t('dash.shopName', 'Shop name')} error={fe.name?.message}>
            {(a) => <Input {...a} {...register('name')} />}
          </FormField>
          <FormField label={t('auth.city', 'City')} error={fe.city?.message}>
            {(a) => <Input {...a} {...register('city')} />}
          </FormField>
          <FormField
            label={t('dash.about', 'About the shop')}
            optional
            error={fe.description?.message}
          >
            {(a) => <Textarea {...a} {...register('description')} rows={5} />}
          </FormField>
          <div>
            <Button type="submit" loading={formState.isSubmitting} disabled={!formState.isDirty}>
              {t('dash.saveChanges', 'Save changes')}
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
