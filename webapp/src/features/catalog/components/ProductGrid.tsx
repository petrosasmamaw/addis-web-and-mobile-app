import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Badge, cn, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { cloudinaryThumb, formatPrice } from '@/lib/format';
import type { ProductCard as Card } from '@/lib/types';
import { productApi } from '@/features/product/api';

export function ProductCard({ p }: { p: Card }) {
  const { t } = useTranslation();
  // On press (before the click lands) start loading the detail and the contact, so the page
  // opens ready. Not on hover: loading the detail records a view.
  const prefetchDetail = productApi.usePrefetch('product');
  const prefetchContact = productApi.usePrefetch('prefetchContact');
  return (
    <Link
      to={`/products/${p.slug}`}
      onPointerDown={() => {
        prefetchDetail(p.slug, { ifOlderThan: 60 });
        prefetchContact({ kind: 'products', id: p.id }, { ifOlderThan: 300 });
      }}
      className="group flex flex-col overflow-hidden rounded-panel border border-line bg-surface transition-shadow duration-200 hover:shadow-card"
    >
      <div className="relative aspect-square overflow-hidden brand-tint">
        {p.coverImage ? (
          <img
            src={cloudinaryThumb(p.coverImage, 400)}
            srcSet={`${cloudinaryThumb(p.coverImage, 400)} 400w, ${cloudinaryThumb(p.coverImage, 700)} 700w`}
            sizes="(min-width: 1024px) 280px, 50vw"
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-small text-muted">
            {t('product.noPhoto')}
          </span>
        )}
        {p.condition !== 'new' && (
          <Badge tone="volt" className="absolute top-2 left-2">
            {t(`condition.${p.condition}`)}
          </Badge>
        )}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pt-2.5 pb-2.5 md:px-3">
        <span className="line-clamp-2 min-h-[2.4em] text-[13.5px] leading-[1.25] font-semibold text-ink md:text-body md:leading-snug">
          {p.title}
        </span>
        <div className="mt-1.5 flex items-end gap-1.5">
          <div className="min-w-0 flex-1">
            <span className="block truncate text-price text-volt-ink tabular">
              {formatPrice(p.price, p.currency)}
            </span>
            <span className="block truncate text-[11.5px] text-muted md:text-small">
              {p.shop.name} · {p.shop.city}
            </span>
          </div>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-volt-tint text-volt-ink transition-colors group-hover:bg-volt-ink group-hover:text-white">
            <ArrowRight size={16} strokeWidth={2.25} aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

const gridCols =
  'grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-5 min-[1440px]:grid-cols-5';

export function ProductGridSkeleton({
  count = 8,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn(gridCols, className)} aria-busy>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="flex flex-col gap-2.5 rounded-panel border border-line bg-surface p-2"
        >
          <Skeleton className="aspect-square rounded-[12px]" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-full" />
        </div>
      ))}
    </div>
  );
}

/** Loading, error (with Retry), empty (with one action) and the grid itself. */
export function ProductGrid({
  items,
  loading,
  error,
  onRetry,
  empty,
  skeletonCount,
  className,
  fourMax,
}: {
  items: Card[] | undefined;
  loading: boolean;
  error?: string;
  onRetry?: () => void;
  empty: { title: string; body?: string; action?: ReactNode };
  skeletonCount?: number;
  className?: string;
  /** Keep 4 columns on wide screens (side-by-side with a filter sidebar). */
  fourMax?: boolean;
}) {
  if (loading && !items) return <ProductGridSkeleton count={skeletonCount} className={className} />;
  if (error && !items) return <ErrorState message={error} onRetry={onRetry} />;
  if (!items?.length) return <EmptyState {...empty} />;
  return (
    <div
      className={cn(
        gridCols,
        fourMax && 'lg:grid-cols-3 xl:grid-cols-4 min-[1440px]:grid-cols-4',
        loading && 'opacity-60 transition-opacity',
        className,
      )}
    >
      {items.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
