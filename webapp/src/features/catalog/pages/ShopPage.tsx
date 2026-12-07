import { BadgeCheck, MapPin, Package } from 'lucide-react';
import { HeroStats } from '@/features/dashboard/common';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { pageX } from '@/components/layout/PublicShell';
import { Avatar, cn, EmptyState, ErrorState, Pagination, Skeleton } from '@/components/ui';
import { ContactReveal } from '@/features/product/ContactReveal';
import { errorMessage } from '@/lib/errors';
import { cloudinaryThumb, useDocumentMeta } from '@/lib/format';
import { useShopProductsQuery, useShopQuery } from '../api';
import { ProductGrid } from '../components/ProductGrid';

export function ShopPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const shop = useShopQuery(slug);
  const products = useShopProductsQuery({ slug, page }, { skip: !shop.data });
  useDocumentMeta(shop.data?.name, shop.data?.description ?? undefined);

  if (shop.isLoading)
    return (
      <div className={cn(pageX, 'py-10')}>
        <Skeleton className="h-16 w-72" />
      </div>
    );
  if (shop.isError || !shop.data) {
    const notFound = (shop.error as { status?: number } | undefined)?.status === 404;
    return notFound ? (
      <EmptyState
        title={t('shop.notFound')}
        action={
          <Link to="/products" className="text-link hover:underline">
            {t('listing.browse')}
          </Link>
        }
      />
    ) : (
      <ErrorState message={errorMessage(shop.error)} onRetry={shop.refetch} />
    );
  }
  const s = shop.data;
  return (
    <>
      {s.coverUrl && (
        <img
          src={cloudinaryThumb(s.coverUrl, 1600)}
          alt=""
          className="h-40 w-full brand-tint object-cover md:h-56"
        />
      )}
      <div className={cn(pageX, 'py-4 md:py-8')}>
        <div className="grid gap-4 md:gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-4">
            <div className="relative overflow-hidden rounded-[28px] navy-gradient p-5 shadow-card md:p-7">
              <div className="flex items-start gap-4">
                <span className="shrink-0 rounded-full ring-2 ring-accent ring-offset-2 ring-offset-ink">
                  <Avatar src={cloudinaryThumb(s.logoUrl, 160)} name={s.name} size={72} />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold tracking-[0.12em] text-accent uppercase">
                    {t('shop.eyebrow', 'Shop')}
                  </p>
                  <h1 className="text-h2 text-white md:text-h1">{s.name}</h1>
                  <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-small font-semibold text-white">
                    <BadgeCheck size={14} className="text-accent" aria-hidden />
                    {t('shop.verified', 'Verified shop')}
                  </p>
                </div>
              </div>
              <div className="mt-5">
                <HeroStats
                  stats={[
                    { icon: Package, label: t('shop.products'), value: s.productCount },
                    { icon: MapPin, label: t('el.city', 'City'), value: s.city ?? '—' },
                  ]}
                />
              </div>
            </div>
            {s.description && (
              <section className="card p-4 md:p-6">
                <h2 className="section-title text-h3">{t('electricians.about')}</h2>
                <p className="mt-3 whitespace-pre-line">{s.description}</p>
              </section>
            )}
          </div>
          <aside className="lg:sticky lg:top-[140px] lg:self-start">
            <ContactReveal target={{ kind: 'shops', id: s.slug }} />
          </aside>
        </div>
        <h2 className="section-title mt-8 text-h3 md:mt-10 md:text-h2">{t('shop.products')}</h2>
        <ProductGrid
          className="mt-6"
          items={products.data?.items}
          loading={products.isFetching || !products.data}
          error={products.isError ? errorMessage(products.error) : undefined}
          onRetry={products.refetch}
          empty={{
            title: t('shop.empty'),
            action: (
              <Link to="/products" className="text-link hover:underline">
                {t('listing.browse')}
              </Link>
            ),
          }}
        />
        {products.data && (
          <div className="mt-12">
            <Pagination
              page={page}
              totalPages={products.data.meta.totalPages}
              onChange={(p) => setSp(p > 1 ? { page: String(p) } : {})}
            />
          </div>
        )}
      </div>
    </>
  );
}
