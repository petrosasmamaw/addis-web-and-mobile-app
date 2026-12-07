import { Search } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Input, RadioGroup, Select } from '@/components/ui';
import type { Category, Condition } from '@/lib/types';
import type { CatalogFilters } from '../filters';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-5 first:pt-0 last:border-0">
      <h3 className="section-title mb-3 text-label">{title}</h3>
      {children}
    </section>
  );
}

export interface FilterPanelProps {
  filters: CatalogFilters;
  update: (p: Partial<CatalogFilters>) => void;
  categories: Category[];
  brands: { name: string; count: number }[];
}

/** Stacked sections separated by dividers, no boxes. Used in the sidebar and in the mobile drawer. */
export function FilterPanel({ filters, update, categories, brands }: FilterPanelProps) {
  const { t } = useTranslation();
  const [min, setMin] = useState(filters.minPrice?.toString() ?? '');
  const [max, setMax] = useState(filters.maxPrice?.toString() ?? '');
  const [brandQ, setBrandQ] = useState('');
  // Keep the price inputs in step with the URL (Back button, chip removal).
  const [synced, setSynced] = useState({ min: filters.minPrice, max: filters.maxPrice });
  if (synced.min !== filters.minPrice || synced.max !== filters.maxPrice) {
    setSynced({ min: filters.minPrice, max: filters.maxPrice });
    setMin(filters.minPrice?.toString() ?? '');
    setMax(filters.maxPrice?.toString() ?? '');
  }

  const applyPrice = (e: FormEvent) => {
    e.preventDefault();
    const lo = min === '' ? undefined : Number(min);
    const hi = max === '' ? undefined : Number(max);
    if (lo !== undefined && hi !== undefined && lo > hi) update({ minPrice: hi, maxPrice: lo });
    else update({ minPrice: lo, maxPrice: hi });
  };

  const catOptions = categories.flatMap((c) => [
    { value: c.slug, label: c.name },
    ...c.children.map((ch) => ({ value: ch.slug, label: `— ${ch.name}` })),
  ]);
  const shownBrands = brands
    .filter((b) => b.name.toLowerCase().includes(brandQ.toLowerCase()))
    .slice(0, 12);

  return (
    <div>
      <Section title={t('filters.category')}>
        <Select
          aria-label={t('filters.category')}
          value={filters.category ?? ''}
          onChange={(e) => update({ category: e.target.value || undefined })}
          options={catOptions}
          placeholder={t('filters.allCategories')}
        />
      </Section>
      <Section title={t('filters.price')}>
        <form onSubmit={applyPrice} className="flex items-center gap-2">
          <Input
            aria-label={t('filters.minPrice')}
            inputMode="numeric"
            type="number"
            min={0}
            placeholder={t('filters.min')}
            value={min}
            onChange={(e) => setMin(e.target.value)}
          />
          <span className="text-muted">–</span>
          <Input
            aria-label={t('filters.maxPrice')}
            inputMode="numeric"
            type="number"
            min={0}
            placeholder={t('filters.max')}
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
          <Button type="submit" variant="secondary" size="md" className="px-3">
            {t('filters.go')}
          </Button>
        </form>
      </Section>
      {brands.length > 0 && (
        <Section title={t('filters.brand')}>
          {brands.length > 6 && (
            <Input
              className="mb-3"
              leading={<Search size={16} strokeWidth={1.75} />}
              aria-label={t('filters.searchBrands')}
              placeholder={t('filters.searchBrands')}
              value={brandQ}
              onChange={(e) => setBrandQ(e.target.value)}
            />
          )}
          <div className="flex flex-col gap-2">
            {shownBrands.map((b) => (
              <Checkbox
                key={b.name}
                label={
                  <>
                    {b.name} <span className="text-small text-muted tabular">{b.count}</span>
                  </>
                }
                checked={filters.brand?.toLowerCase() === b.name.toLowerCase()}
                onChange={(e) => update({ brand: e.target.checked ? b.name : undefined })}
              />
            ))}
          </div>
        </Section>
      )}
      <Section title={t('filters.condition')}>
        <RadioGroup<Condition | 'any'>
          name="condition"
          value={filters.condition ?? 'any'}
          onChange={(v) => update({ condition: v === 'any' ? undefined : v })}
          options={[
            { value: 'any', label: t('filters.any') },
            { value: 'new', label: t('condition.new') },
            { value: 'used', label: t('condition.used') },
            { value: 'refurbished', label: t('condition.refurbished') },
          ]}
        />
      </Section>
      <Section title={t('filters.availability')}>
        <Checkbox
          label={t('filters.inStockOnly')}
          checked={Boolean(filters.inStock)}
          onChange={(e) => update({ inStock: e.target.checked || undefined })}
        />
      </Section>
    </div>
  );
}
