import { SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { pageX } from '@/components/layout/PublicShell';
import { Breadcrumbs, Button, Chip, cn, Drawer, Pagination, Select } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatPrice, useDocumentMeta } from '@/lib/format';
import type { Category, Sort } from '@/lib/types';
import { useBrandsQuery, useCategoriesQuery, useProductsQuery } from '../api';
import { FilterPanel } from '../components/FilterPanel';
import { ProductGrid } from '../components/ProductGrid';
import { useCatalogFilters, type CatalogFilters } from '../filters';

function findCategory(tree: Category[], slug?: string) {
  if (!slug) return undefined;
  for (const c of tree) {
    if (c.slug === slug) return { cat: c, parent: undefined };
    const ch = c.children.find((x) => x.slug === slug);
    if (ch) return { cat: ch, parent: c };
  }
  return undefined;
}

export function ListingPage() {
  const { t } = useTranslation();
  const { filters, update, clear } = useCatalogFilters();
  const [drawer, setDrawer] = useState(false);
  const { data: cats = [] } = useCategoriesQuery();
  const list = useProductsQuery({ ...filters, limit: 24 });
  const { page: _p, sort: _s, ...brandFilter } = filters;
  const brands = useBrandsQuery(brandFilter);

  const found = findCategory(cats, filters.category);
  const heading = filters.q
    ? t('listing.resultsFor', { q: filters.q })
    : (found?.cat.name ?? t('listing.all'));
  useDocumentMeta(
    heading,
    t('listing.metaDescription', { what: found?.cat.name ?? t('listing.allLower') }),
  );

  const chips: { key: keyof CatalogFilters; label: string }[] = [];
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”` });
  if (found) chips.push({ key: 'category', label: found.cat.name });
  if (filters.minPrice !== undefined)
    chips.push({ key: 'minPrice', label: t('listing.from', { v: formatPrice(filters.minPrice) }) });
  if (filters.maxPrice !== undefined)
    chips.push({ key: 'maxPrice', label: t('listing.to', { v: formatPrice(filters.maxPrice) }) });
  if (filters.brand) chips.push({ key: 'brand', label: filters.brand });
  if (filters.condition)
    chips.push({ key: 'condition', label: t(`condition.${filters.condition}`) });
  if (filters.inStock) chips.push({ key: 'inStock', label: t('filters.inStockOnly') });
  if (filters.city) chips.push({ key: 'city', label: filters.city });

  const panel = (
    <FilterPanel filters={filters} update={update} categories={cats} brands={brands.data ?? []} />
  );
  const total = list.data?.meta.total;

  return (
    <div className={cn(pageX, 'py-4 md:py-8')}>
      <Breadcrumbs
        items={[
          { label: t('nav.home'), to: '/' },
          ...(found?.parent
            ? [{ label: found.parent.name, to: `/products?category=${found.parent.slug}` }]
            : []),
          { label: found?.cat.name ?? t('listing.all') },
        ]}
      />
      <h1 className="section-title mt-3 text-h2 md:text-h1">{heading}</h1>

      <div className="mt-4 flex gap-6 md:mt-6 xl:gap-8">
        <aside className="card sticky top-[140px] hidden max-h-[calc(100dvh-10rem)] w-[270px] shrink-0 self-start overflow-y-auto p-5 lg:block">
          {panel}
        </aside>

        <div className="min-w-0 flex-1">
          <div className="card flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 md:px-4">
            <p className="text-small font-semibold text-ink-soft tabular" aria-live="polite">
              {total === undefined ? ' ' : t('listing.count', { count: total })}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                className="lg:hidden"
                icon={<SlidersHorizontal size={16} strokeWidth={1.75} />}
                onClick={() => setDrawer(true)}
              >
                {t('filters.title')}
                {chips.length > 0 && <span className="tabular">({chips.length})</span>}
              </Button>
              <Select
                aria-label={t('listing.sort')}
                className="w-44"
                value={filters.sort ?? 'newest'}
                onChange={(e) =>
                  update({
                    sort: e.target.value === 'newest' ? undefined : (e.target.value as Sort),
                  })
                }
                options={(['newest', 'price_asc', 'price_desc', 'popular'] as const).map((s) => ({
                  value: s,
                  label: t(`sort.${s}`),
                }))}
              />
            </div>
          </div>

          {chips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-4">
              {chips.map((c) => (
                <Chip
                  key={c.key}
                  removeLabel={t('filters.remove')}
                  onRemove={() => update({ [c.key]: undefined })}
                >
                  {c.label}
                </Chip>
              ))}
              <button
                type="button"
                onClick={clear}
                className="rounded-sm px-1 text-small font-bold text-volt-ink hover:underline"
              >
                {t('filters.clearAll')}
              </button>
            </div>
          )}

          <ProductGrid
            fourMax
            className="mt-4"
            skeletonCount={12}
            items={list.data?.items}
            loading={list.isFetching}
            error={list.isError ? errorMessage(list.error) : undefined}
            onRetry={list.refetch}
            empty={{
              title: t('listing.emptyTitle'),
              body: t('listing.emptyBody'),
              action: chips.length ? (
                <Button variant="secondary" onClick={clear}>
                  {t('filters.clearAll')}
                </Button>
              ) : undefined,
            }}
          />
          {list.data && (
            <div className="mt-12">
              <Pagination
                page={filters.page}
                totalPages={list.data.meta.totalPages}
                onChange={(page) => {
                  update({ page });
                  window.scrollTo({ top: 0 });
                }}
              />
            </div>
          )}
        </div>
      </div>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        title={t('filters.title')}
        footer={
          <Button className="w-full" onClick={() => setDrawer(false)}>
            {total === undefined ? t('filters.done') : t('filters.show', { count: total })}
          </Button>
        }
      >
        {panel}
      </Drawer>
    </div>
  );
}
