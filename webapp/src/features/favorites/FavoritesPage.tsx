import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { pageX } from '@/components/layout/PublicShell';
import { buttonClass, cn, Pagination } from '@/components/ui';
import { ProductGrid } from '@/features/catalog/components/ProductGrid';
import { errorMessage } from '@/lib/errors';
import { useDocumentMeta } from '@/lib/format';
import { useFavoritesQuery } from './api';

export function FavoritesPage() {
  const { t } = useTranslation();
  useDocumentMeta(t('favorites.title'));
  const [sp, setSp] = useSearchParams();
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const q = useFavoritesQuery(page, { refetchOnMountOrArgChange: true });
  return (
    <div className={cn(pageX, 'py-4 md:py-8')}>
      <h1 className="section-title text-h2 md:text-h1">{t('favorites.title')}</h1>
      <ProductGrid
        className="mt-4 md:mt-6"
        items={q.data?.items}
        loading={q.isFetching}
        error={q.isError ? errorMessage(q.error) : undefined}
        onRetry={q.refetch}
        empty={{
          title: t('favorites.emptyTitle'),
          body: t('favorites.emptyBody'),
          action: (
            <Link to="/products" className={buttonClass('primary')}>
              {t('listing.browse')}
            </Link>
          ),
        }}
      />
      {q.data && (
        <div className="mt-12">
          <Pagination
            page={page}
            totalPages={q.data.meta.totalPages}
            onChange={(p) => setSp(p > 1 ? { page: String(p) } : {})}
          />
        </div>
      )}
    </div>
  );
}
