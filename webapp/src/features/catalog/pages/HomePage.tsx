import { ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { pageX } from '@/components/layout/PublicShell';
import { categoryIcon, cn, ErrorState, IconTile, SectionTitle, Skeleton } from '@/components/ui';
import { ElectricianTile } from '@/features/electricians/components';
import { useElectriciansQuery } from '@/features/electricians/api';
import { errorMessage } from '@/lib/errors';
import { useDocumentMeta } from '@/lib/format';
import { useCategoriesQuery, useProductsQuery } from '../api';
import { ProductGrid } from '../components/ProductGrid';

type Slide = {
  title: string;
  text: string;
  image: string;
  /** Optional wide-aspect variant used on sm+ screens so subjects fill from the middle to right without head crop. */
  pcImage?: string;
  actions: [string, string][];
  /** Controls desktop width/crop behavior. */
  framing: 'portrait' | 'scene' | 'wide-pc';
  /** Mobile crop focal position. */
  objectPos: string;
};

/** Same four slides as the app's home banner; swipeable, auto-advances every 5 seconds. */
function PromoCarousel() {
  const { t } = useTranslation();
  const slides: Slide[] = [
    {
      title: t('home.promo1Title', 'Quality electrical supplies'),
      text: t(
        'home.promo1Text',
        'Cables, lighting, solar and tools from verified local shops.',
      ),
      image: '/promo/promo-supplies.jpg',
      actions: [[t('home.shopNow', 'Shop now'), '/products']],
      framing: 'portrait',
      objectPos: 'object-[70%_50%]',
    },
    {
      title: t('home.promo2Title', 'Trusted electricians near you'),
      text: t('home.promo2Text', 'Filter by skill and contact pros in your area.'),
      image: '/promo/promo-electricians.jpg',
      pcImage: '/promo/promo-electricians-pc.jpg',
      actions: [[t('home.findNow', 'Find now'), '/electricians']],
      framing: 'wide-pc',
      objectPos: 'object-[76%_12%]',
    },
    {
      title: t('home.promo3Title', 'Open your shop here'),
      text: t(
        'home.promo3Text',
        'List products, manage stock, and reach buyers nationwide.',
      ),
      image: '/promo/promo-shop.jpg',
      actions: [[t('home.registerShop', 'Register as shop'), '/register?role=shop']],
      framing: 'scene',
      objectPos: 'object-[68%_32%]',
    },
    {
      title: t('home.promo4Title', 'Get hired as an electrician'),
      text: t(
        'home.promo4Text',
        'Show your skills, portfolio and get direct calls from customers.',
      ),
      image: '/promo/promo-hire.jpg',
      pcImage: '/promo/promo-hire-pc.jpg',
      actions: [
        [t('home.registerElectrician', 'Register as electrician'), '/register?role=electrician'],
      ],
      framing: 'wide-pc',
      objectPos: 'object-[76%_6%]',
    },
  ];
  const ref = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = (n: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => go((i + 1) % slides.length), 5000);
    return () => window.clearInterval(id);
  }, [i, paused, slides.length]);

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-[20px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-roledescription="carousel"
      >
        {slides.map((s, n) => (
          <section
            key={s.title}
            aria-roledescription="slide"
            aria-label={`${n + 1} / ${slides.length}`}
            className="relative h-[184px] w-full shrink-0 snap-start overflow-hidden rounded-[20px] bg-[#0a162e] sm:h-[210px] md:h-[260px] lg:h-[304px]"
          >
            <picture>
              {s.pcImage && <source media="(min-width: 640px)" srcSet={s.pcImage} />}
              <img
                src={s.image}
                alt=""
                className={cn(
                  'pointer-events-none absolute inset-0 size-full object-cover sm:[mask-image:linear-gradient(to_right,transparent_0%,black_22%)]',
                  s.objectPos,
                  s.framing === 'wide-pc'
                    ? 'sm:left-auto sm:right-0 sm:w-[95%] md:w-[93%] lg:w-[92%] sm:object-[right_15%]'
                    : s.framing === 'portrait'
                      ? 'sm:left-auto sm:right-0 sm:h-full sm:w-auto sm:max-w-none sm:object-contain sm:object-right'
                      : 'sm:left-auto sm:right-0 sm:w-[74%] md:w-[70%] lg:w-[66%] sm:object-[right_32%]',
                )}
                loading={n === 0 ? 'eager' : 'lazy'}
              />
            </picture>
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-r from-[#0a162e]/85 via-[#0a162e]/35 via-42% to-transparent sm:from-[#0a162e] sm:via-[#0a162e]/48 sm:via-40% sm:to-transparent"
            />
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-[#0a162e]/35 via-transparent to-transparent"
            />
            <div className="relative flex h-full flex-col p-4 pl-[18px] sm:max-w-md sm:p-5 md:max-w-lg md:px-9 md:py-7 lg:max-w-[580px] lg:px-11 lg:py-8">
              <h2
                className="max-w-[15ch] text-[18px] leading-[1.14] font-extrabold text-white drop-shadow-[0_1px_10px_rgba(16,29,73,0.65)] sm:max-w-[17ch] md:max-w-[18ch] md:text-[1.875rem] lg:text-[2.375rem]"
                style={{ textShadow: '0 2px 18px rgba(16,29,73,0.55)' }}
              >
                {s.title}
              </h2>
              <p
                className="mt-1.5 max-w-[26ch] line-clamp-2 text-[11.5px] font-semibold leading-snug text-accent sm:text-[12px] md:mt-2.5 md:max-w-[38ch] md:text-body md:font-normal md:text-white/90"
                style={{ textShadow: '0 1px 10px rgba(16,29,73,0.65)' }}
              >
                {s.text}
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-2 md:pt-4">
                {s.actions.map(([label, to], j) => (
                  <Link
                    key={to}
                    to={to}
                    tabIndex={n === i ? 0 : -1}
                    className={cn(
                      'inline-flex items-center rounded-full border px-3.5 py-[7px] text-[12px] font-extrabold whitespace-nowrap text-white backdrop-blur-md transition-colors sm:text-[12.5px] md:px-5 md:py-2.5 md:text-[14px]',
                      j === 0
                        ? 'border-white/50 bg-white/20 hover:bg-white/28'
                        : 'border-white/40 bg-white/10 hover:bg-white/20',
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="mt-2.5 flex justify-center gap-1.5">
        {slides.map((s, n) => (
          <button
            key={s.title}
            type="button"
            aria-label={t('home.goToSlide', 'Slide {{n}}', { n: n + 1 })}
            aria-current={n === i}
            onClick={() => go(n)}
            className={cn(
              'h-[7px] rounded-full transition-all duration-250',
              n === i ? 'w-5 bg-volt-ink' : 'w-[7px] bg-line hover:bg-volt',
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** One horizontal row of electrician cards, with arrow buttons on wider screens. */
function ElectriciansRow() {
  const { t } = useTranslation();
  const pros = useElectriciansQuery({ page: 1, limit: 10, available: true });
  const ref = useRef<HTMLDivElement>(null);
  const items = pros.data?.items ?? [];
  if (pros.isError) {
    return (
      <section className={cn(pageX, 'pt-5 md:pt-10')}>
        <ErrorState message={errorMessage(pros.error)} onRetry={pros.refetch} />
      </section>
    );
  }
  if (!pros.isLoading && !items.length) return null;
  const scroll = (dir: 1 | -1) =>
    ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className={cn(pageX, 'pt-5 md:pt-10')}>
      <div className="flex items-center gap-2">
        <SectionTitle
          className="flex-1"
          action={{ label: t('home.seeAll', 'See all'), to: '/electricians' }}
        >
          {t('home.availableElectricians', 'Available electricians')}
        </SectionTitle>
        {(['-1', '1'] as const).map((d) => {
          const Icon = d === '1' ? ChevronRight : ChevronLeft;
          return (
            <button
              key={d}
              type="button"
              aria-label={d === '1' ? t('common.next', 'Next') : t('common.previous', 'Previous')}
              onClick={() => scroll(d === '1' ? 1 : -1)}
              className="hidden size-9 items-center justify-center rounded-full border border-line bg-surface text-ink hover:border-volt hover:text-volt-ink md:flex"
            >
              <Icon size={18} aria-hidden />
            </button>
          );
        })}
      </div>
      <div
        ref={ref}
        className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] md:mx-0 md:mt-5 md:gap-4 md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {pros.isLoading
          ? Array.from({ length: 6 }, (_, n) => (
              <Skeleton
                key={n}
                className="h-[196px] w-[190px] shrink-0 rounded-[20px] md:w-[210px]"
              />
            ))
          : items.map((e) => <ElectricianTile key={e.id} e={e} />)}
      </div>
    </section>
  );
}

export function HomePage() {
  const { t } = useTranslation();
  useDocumentMeta(t('home.metaTitle'), t('home.metaDescription'));
  const cats = useCategoriesQuery();
  const fresh = useProductsQuery({ sort: 'newest', limit: 10, page: 1 });
  const roots = cats.data ?? [];
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const on = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <>
      <h1 className="sr-only">{t('home.headline')}</h1>
      <section className={cn(pageX, 'pt-4 md:pt-8')}>
        <PromoCarousel />
      </section>

      <ElectriciansRow />

      <section className={cn(pageX, 'pt-4 md:pt-8')}>
        <SectionTitle action={{ label: t('home.seeAll', 'See all'), to: '/products' }}>
          {t('home.categories')}
        </SectionTitle>
        <div className="-mx-4 mt-3 flex gap-2.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:mt-5 md:grid md:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] md:gap-3 md:px-0 [&::-webkit-scrollbar]:hidden">
          {cats.isError ? (
            <div className="col-span-full">
              <ErrorState message={errorMessage(cats.error)} onRetry={cats.refetch} />
            </div>
          ) : cats.isLoading ? (
            Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-[112px] w-[100px] shrink-0 rounded-[14px]" />
            ))
          ) : (
            roots.map((c) => (
                <IconTile
                  key={c.slug}
                  icon={categoryIcon(c.icon)}
                  image={c.imageUrl}
                  label={c.name}
                  to={`/products?category=${c.slug}`}
                  className="md:w-auto"
                />
              ))
          )}
        </div>
      </section>

      <section className={cn(pageX, 'pt-6 pb-4 md:pt-10')}>
        <SectionTitle action={{ label: t('home.seeAll', 'See all'), to: '/products?sort=newest' }}>
          {t('home.newArrivals')}
        </SectionTitle>
        <ProductGrid
          className="mt-3 md:mt-5"
          items={fresh.data?.items}
          loading={fresh.isFetching}
          error={fresh.isError ? errorMessage(fresh.error) : undefined}
          onRetry={fresh.refetch}
          empty={{
            title: t('home.noProducts'),
            action: (
              <Link to="/register?role=shop" className="text-link hover:underline">
                {t('home.becomeShop')}
              </Link>
            ),
          }}
        />
      </section>

      {showTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed right-4 bottom-[82px] z-30 flex size-12 items-center justify-center rounded-full bg-volt-ink text-white shadow-card md:right-8 md:bottom-8"
        >
          <ArrowUp size={22} strokeWidth={2} />
        </button>
      )}
    </>
  );
}
