import { Search } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Avatar, cn, Spinner } from '@/components/ui';
import { cloudinaryThumb, formatPrice, useDebounced } from '@/lib/format';
import { useSearchQuery } from './api';

interface Row {
  key: string;
  to: string;
  title: string;
  sub: string;
  image?: string;
  round?: boolean;
}

/** Top-bar search: 300 ms debounce, grouped dropdown, arrow keys + Enter, Escape closes. */
export function SearchBox() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const loc = useLocation();
  const listId = useId();
  const [q, setQ] = useState(() => new URLSearchParams(loc.search).get('q') ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLFormElement>(null);
  const term = useDebounced(q.trim(), 300);
  const { data, isFetching } = useSearchQuery(term, { skip: term.length < 2 });

  useEffect(() => {
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const groups = useMemo(() => {
    if (!data || term.length < 2) return [];
    const g: { title: string; rows: Row[] }[] = [
      {
        title: t('search.products'),
        rows: data.products.map((p) => ({
          key: `p${p.id}`,
          to: `/products/${p.slug}`,
          title: p.title,
          sub: formatPrice(p.price, p.currency),
          image: cloudinaryThumb(p.coverImage, 80),
        })),
      },
      {
        title: t('search.shops'),
        rows: data.shops.map((s) => ({
          key: `s${s.slug}`,
          to: `/shops/${s.slug}`,
          title: s.name,
          sub: s.city,
          image: cloudinaryThumb(s.logoUrl, 80),
          round: true,
        })),
      },
      {
        title: t('search.electricians'),
        rows: data.electricians.map((e) => ({
          key: `e${e.id}`,
          to: `/electricians/${e.id}`,
          title: e.fullName,
          sub: e.headline ?? e.city ?? '',
          image: cloudinaryThumb(e.avatarUrl, 80),
          round: true,
        })),
      },
    ];
    return g.filter((x) => x.rows.length);
  }, [data, term, t]);
  const flat = groups.flatMap((g) => g.rows);

  const go = (to: string) => {
    setOpen(false);
    setActive(-1);
    nav(to);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const row = flat[active];
    if (row) return go(row.to);
    go(q.trim() ? `/products?q=${encodeURIComponent(q.trim())}` : '/products');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, flat.length - 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, -1));
    else if (e.key === 'Escape') setOpen(false);
    else return;
    setOpen(true);
    e.preventDefault();
  };

  const showList = open && term.length >= 2;
  let idx = -1;
  return (
    <form
      ref={wrap}
      role="search"
      onSubmit={submit}
      className="relative mx-auto w-full md:max-w-xl"
    >
      <Search
        size={18}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        type="search"
        role="combobox"
        aria-label={t('search.label')}
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        placeholder={t('search.placeholder')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKey}
        className="h-[42px] w-full rounded-[12px] border border-line bg-canvas pr-9 pl-10 font-medium text-body text-ink placeholder:text-muted transition-colors hover:border-ink-soft/40 focus-visible:border-link focus-visible:bg-surface"
      />
      {isFetching && (
        <span className="absolute top-1/2 right-3 -translate-y-1/2">
          <Spinner label={t('common.loading')} />
        </span>
      )}
      {showList && (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-control border border-line bg-surface py-2 shadow-pop"
        >
          {groups.map((g) => (
            <div key={g.title} role="group" aria-label={g.title} className="py-1">
              <p className="px-3 pb-1 text-label text-muted">{g.title}</p>
              {g.rows.map((r) => {
                idx++;
                const i = idx;
                return (
                  <div
                    key={r.key}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      go(r.to);
                    }}
                    onMouseEnter={() => setActive(i)}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 px-3 py-2',
                      i === active && 'bg-canvas',
                    )}
                  >
                    {r.round ? (
                      <Avatar src={r.image} name={r.title} size={32} />
                    ) : r.image ? (
                      <img
                        src={r.image}
                        alt=""
                        className="size-8 rounded-[6px] bg-canvas object-cover"
                      />
                    ) : (
                      <span className="size-8 rounded-[6px] bg-canvas" />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-body text-ink">{r.title}</span>
                      <span className="block truncate text-small text-muted">{r.sub}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
          {!flat.length && !isFetching && (
            <p className="px-3 py-2 text-muted">{t('search.none', { q: term })}</p>
          )}
          <button
            type="submit"
            className="mt-1 w-full border-t border-line px-3 pt-2.5 pb-1 text-left text-small text-link hover:underline"
          >
            {t('search.all', { q: term })}
          </button>
        </div>
      )}
    </form>
  );
}
