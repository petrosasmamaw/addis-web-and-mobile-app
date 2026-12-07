import { Heart, Share2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useToast } from '@/app/toast';
import { pageX } from '@/components/layout/PublicShell';
import {
  Avatar,
  Badge,
  Breadcrumbs,
  Button,
  cn,
  EmptyState,
  ErrorState,
  ImageGallery,
  PriceTag,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import { useAuth } from '@/features/auth/hooks';
import { ProductGrid } from '@/features/catalog/components/ProductGrid';
import { useSetFavoriteMutation } from '@/features/favorites/api';
import { errorMessage } from '@/lib/errors';
import { cloudinaryThumb, formatPrice, useDocumentMeta } from '@/lib/format';
import type { ProductDetail } from '@/lib/types';
import { useProductQuery, useRelatedQuery } from './api';
import { ContactReveal } from './ContactReveal';

function FavoriteButton({ p, cacheKey }: { p: ProductDetail; cacheKey: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const [setFavorite, favState] = useSetFavoriteMutation();
  const on = Boolean(p.isFavorite);
  const toggle = async () => {
    if (!user) return nav(`/login?next=${encodeURIComponent(loc.pathname)}`);
    try {
      await setFavorite({ productId: p.id, cacheKey, favorite: !on }).unwrap();
    } catch (e) {
      toast(errorMessage(e, t('favorites.failed')), 'danger');
    }
  };
  return (
    <Button
      variant="secondary"
      size="lg"
      aria-pressed={on}
      loading={favState.isLoading}
      onClick={() => void toggle()}
      icon={<Heart size={18} strokeWidth={1.75} className={cn(on && 'fill-danger text-danger')} />}
    >
      {on ? t('favorites.saved') : t('favorites.save')}
    </Button>
  );
}

function DetailSkeleton() {
  return (
    <div className={cn(pageX, 'grid gap-10 py-8 lg:grid-cols-2')}>
      <Skeleton className="aspect-square rounded-panel" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

export function ProductPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const toast = useToast();
  const q = useProductQuery(slug);
  const p = q.data;
  const related = useRelatedQuery(p?.id ?? '', { skip: !p });
  useDocumentMeta(
    p?.title,
    p
      ? `${formatPrice(p.price, p.currency)} · ${p.shop.name}, ${p.shop.city}. ${p.description ?? ''}`
      : undefined,
  );

  if (q.isLoading) return <DetailSkeleton />;
  if (q.isError || !p) {
    const notFound = (q.error as { status?: number } | undefined)?.status === 404;
    return notFound ? (
      <EmptyState
        title={t('product.notFound')}
        body={t('product.notFoundBody')}
        action={
          <Link to="/products" className="text-link hover:underline">
            {t('listing.browse')}
          </Link>
        }
      />
    ) : (
      <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} />
    );
  }

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) return navigator.share({ title: p.title, url }).catch(() => undefined);
    await navigator.clipboard.writeText(url).then(() => toast(t('product.linkCopied'), 'success'));
  };
  const specs = Object.entries(p.specs ?? {});
  const facts = [
    p.brand && [t('product.brand'), p.brand],
    p.model && [t('product.model'), p.model],
    [t('product.condition'), t(`condition.${p.condition}`)],
    p.warrantyMonths
      ? [t('product.warranty'), t('product.months', { count: p.warrantyMonths })]
      : null,
  ].filter(Boolean) as [string, string][];

  return (
    <div className={cn(pageX, 'py-4 md:py-8')}>
      <Breadcrumbs
        items={[
          { label: t('nav.home'), to: '/' },
          { label: p.category.name, to: `/products?category=${p.category.slug}` },
          { label: p.title },
        ]}
      />

      <div className="mt-4 grid gap-4 md:mt-6 md:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:gap-8">
        <ImageGallery
          alt={p.title}
          emptyLabel={t('product.noPhoto')}
          images={p.images.map((i) => ({
            id: i.id,
            src: cloudinaryThumb(i.url, 1000)!,
            thumb: cloudinaryThumb(i.url, 160)!,
          }))}
        />

        <div className="flex flex-col gap-4">
          <div className="card p-4 md:p-6">
            <h1 className="text-h2 md:text-h1">{p.title}</h1>
            <div className="mt-3">
              <PriceTag
                size="lg"
                value={formatPrice(p.price, p.currency)}
                negotiable={p.isNegotiable}
                negotiableLabel={t('product.negotiable')}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge status={p.stockStatus} label={t(`stock.${p.stockStatus}`)} />
              {p.condition !== 'new' && <Badge>{t(`condition.${p.condition}`)}</Badge>}
            </div>
          </div>

          <dl className="card divide-y divide-line px-4">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5 text-body">
                <dt className="text-muted">{k}</dt>
                <dd className="text-right text-ink">{v}</dd>
              </div>
            ))}
          </dl>

          <Link
            to={`/shops/${p.shop.slug}`}
            className="card group flex items-center gap-3 p-3 transition-shadow hover:shadow-card"
          >
            <Avatar src={cloudinaryThumb(p.shop.logoUrl, 96)} name={p.shop.name} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-ink group-hover:text-volt-ink">
                {p.shop.name}
              </span>
              <span className="block text-small text-muted">{p.shop.city}</span>
            </span>
          </Link>

          <ContactReveal target={{ kind: 'products', id: p.id }} />
          <div className="flex gap-2">
            <FavoriteButton p={p} cacheKey={slug} />
            <Button
              variant="ghost"
              size="lg"
              icon={<Share2 size={18} strokeWidth={1.75} />}
              onClick={() => void share()}
            >
              {t('product.share')}
            </Button>
          </div>
        </div>
      </div>

      {(p.description || specs.length > 0) && (
        <div className="mt-6 grid gap-4 md:mt-10 md:gap-6 lg:grid-cols-2">
          {p.description && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('product.description')}</h2>
              <p className="mt-4 whitespace-pre-line">{p.description}</p>
            </section>
          )}
          {specs.length > 0 && (
            <section className="card p-4 md:p-6">
              <h2 className="section-title text-h3">{t('product.specs')}</h2>
              <dl className="mt-3 divide-y divide-line">
                {specs.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-2 gap-4 py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}

      {(['fromShop', 'similar'] as const).map((key) =>
        related.data && !related.data[key].length ? null : (
          <section key={key} className="mt-8 md:mt-12">
            <h2 className="section-title text-h3 md:text-h2">
              {key === 'fromShop'
                ? t('product.moreFromShop', { shop: p.shop.name })
                : t('product.similar')}
            </h2>
            <ProductGrid
              className="mt-4 md:mt-6 min-[1440px]:grid-cols-4"
              skeletonCount={4}
              items={related.data?.[key].slice(0, 4)}
              loading={related.isFetching || !related.data}
              error={related.isError ? errorMessage(related.error) : undefined}
              onRetry={related.refetch}
              empty={{ title: '' }}
            />
          </section>
        ),
      )}
    </div>
  );
}
