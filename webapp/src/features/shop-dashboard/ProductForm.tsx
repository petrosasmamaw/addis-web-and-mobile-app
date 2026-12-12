import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Plus, Star, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { useToast } from '@/app/toast';
import {
  Breadcrumbs,
  Button,
  Checkbox,
  cn,
  ErrorState,
  FormField,
  IconButton,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '@/components/ui';
import { useCategoriesQuery } from '@/features/catalog/api';
import {
  upload,
  useCreateProductMutation,
  useDeleteImageMutation,
  useOwnProductQuery,
  useReorderImagesMutation,
  useUpdateProductMutation,
} from '@/features/dashboard/api';
import { PageHeader } from '@/features/dashboard/common';
import type { OwnProduct, ProductImage, ProductInput } from '@/lib/dashTypes';
import { applyFieldErrors, errorMessage } from '@/lib/errors';
import { cloudinaryThumb, useDocumentMeta } from '@/lib/format';

const MAX_IMAGES = 8;
const MAX_MB = 5;
const num = (msg: string, { int = false, min = 0, max = 1e10, required = false } = {}) =>
  z
    .string()
    .trim()
    .refine(
      (v) =>
        v === ''
          ? !required
          : !Number.isNaN(Number(v)) &&
            Number(v) >= min &&
            Number(v) <= max &&
            (!int || Number.isInteger(Number(v))),
      msg,
    );

const schema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  categoryId: z.string().min(1, 'Choose a category'),
  brand: z.string().trim().max(80),
  model: z.string().trim().max(80),
  price: num('Enter a price of 0 or more', { required: true }),
  isNegotiable: z.boolean(),
  condition: z.enum(['new', 'used', 'refurbished']),
  stockStatus: z.enum(['in_stock', 'low_stock', 'out_of_stock']),
  quantity: num('Enter a whole number', { int: true, max: 1_000_000 }),
  warrantyMonths: num('Enter 0–240 months', { int: true, max: 240 }),
  description: z.string().trim().max(5000),
  specs: z
    .array(
      z.object({
        key: z.string().trim().max(60, 'At most 60 characters'),
        value: z.string().trim().max(200, 'At most 200 characters'),
      }),
    )
    .max(20)
    .superRefine((rows, ctx) =>
      rows.forEach((r, i) => {
        if (r.key && !r.value)
          ctx.addIssue({ code: 'custom', path: [i, 'value'], message: 'Enter a value' });
        if (!r.key && r.value)
          ctx.addIssue({ code: 'custom', path: [i, 'key'], message: 'Enter a name' });
      }),
    ),
});
type Values = z.infer<typeof schema>;

const toValues = (p?: OwnProduct): Values => ({
  title: p?.title ?? '',
  categoryId: p ? String(p.categoryId) : '',
  brand: p?.brand ?? '',
  model: p?.model ?? '',
  price: p ? String(p.price) : '',
  isNegotiable: p?.isNegotiable ?? false,
  condition: p?.condition ?? 'new',
  stockStatus: p?.stockStatus ?? 'in_stock',
  quantity: p?.quantity != null ? String(p.quantity) : '',
  warrantyMonths: p?.warrantyMonths != null ? String(p.warrantyMonths) : '',
  description: p?.description ?? '',
  specs: p?.specs ? Object.entries(p.specs).map(([key, value]) => ({ key, value })) : [],
});
const toInput = (v: Values): ProductInput => ({
  title: v.title,
  categoryId: Number(v.categoryId),
  brand: v.brand || null,
  model: v.model || null,
  price: Number(v.price),
  isNegotiable: v.isNegotiable,
  condition: v.condition,
  stockStatus: v.stockStatus,
  quantity: v.quantity === '' ? null : Number(v.quantity),
  warrantyMonths: v.warrantyMonths === '' ? null : Number(v.warrantyMonths),
  description: v.description || null,
  specs: Object.fromEntries(v.specs.filter((s) => s.key && s.value).map((s) => [s.key, s.value])),
});

export function ProductFormPage() {
  const { id } = useParams();
  const q = useOwnProductQuery(id ?? '', { skip: !id });
  // The category <select> must have its options before the form sets its value.
  const cats = useCategoriesQuery();
  if ((id && q.isLoading) || cats.isLoading)
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  if (id && (q.isError || !q.data))
    return <ErrorState message={errorMessage(q.error)} onRetry={q.refetch} />;
  return <ProductForm key={q.data?.id ?? 'new'} product={q.data} />;
}

function ProductForm({ product }: { product?: OwnProduct }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const toast = useToast();
  const editing = Boolean(product);
  useDocumentMeta(editing ? t('pf.editTitle') : t('pf.newTitle'));
  const cats = useCategoriesQuery();
  const [create] = useCreateProductMutation();
  const [update] = useUpdateProductMutation();
  const [banner, setBanner] = useState<string | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const { register, control, handleSubmit, setError, formState, reset } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(product),
  });
  const specs = useFieldArray({ control, name: 'specs' });
  const fe = formState.errors;
  const busy = formState.isSubmitting || uploading;

  const catOptions = useMemo(
    () =>
      (cats.data ?? []).flatMap((c) =>
        c.children.length
          ? c.children.map((s) => ({ value: String(s.id), label: `${c.name} › ${s.name}` }))
          : [{ value: String(c.id), label: c.name }],
      ),
    [cats.data],
  );

  const save = (status?: 'draft' | 'published') =>
    handleSubmit(async (v) => {
      setBanner(null);
      const body = { ...toInput(v), ...(status ? { status } : {}) };
      try {
        if (product) {
          const p = await update({ id: product.id, body }).unwrap();
          reset(toValues(p));
          toast(t('pf.saved'), 'success');
        } else {
          const p = await create(body).unwrap();
          if (pendingPhotos.length) {
            setUploading(true);
            try {
              await upload(
                `/shop/products/${p.id}/images`,
                'images',
                pendingPhotos,
                ['OwnProduct', 'Product'],
              );
              setPendingPhotos([]);
              toast(t('pf.created'), 'success');
            } catch (e) {
              toast(errorMessage(e, t('pf.uploadFailed')), 'danger');
              toast(t('pf.createdAddPhotos'), 'success');
            } finally {
              setUploading(false);
            }
          } else {
            toast(t('pf.createdAddPhotos'), 'success');
          }
          nav(`/dashboard/products/${p.id}/edit`, { replace: true });
        }
      } catch (e) {
        setBanner(
          applyFieldErrors(e, setError, [
            'title',
            'categoryId',
            'brand',
            'model',
            'price',
            'condition',
            'stockStatus',
            'quantity',
            'warrantyMonths',
            'description',
          ]),
        );
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });

  const publishFlow = !product || product.status === 'draft';

  return (
    <form
      noValidate
      onSubmit={publishFlow ? save('published') : save()}
      className="pb-4 max-md:pb-[72px]"
    >
      <Breadcrumbs
        items={[
          { label: t('dash.products'), to: '/dashboard/products' },
          { label: product?.title ?? t('pf.newTitle') },
        ]}
      />
      <div className="mt-4">
        <PageHeader
          eyebrow={t('dash.myShop', 'My shop')}
          title={editing ? t('pf.editTitle') : t('pf.newTitle')}
          sub={
            product ? (
              <>
                {t(`pstatus.${product.status}`)}
                {product.status === 'published' && (
                  <>
                    {' '}
                    ·{' '}
                    <Link className="text-link hover:underline" to={`/products/${product.slug}`}>
                      {t('pf.viewLive')}
                    </Link>
                  </>
                )}
              </>
            ) : (
              t('pf.newSub')
            )
          }
        />
      </div>
      {product?.status === 'hidden' && (
        <p
          role="alert"
          className="mb-4 rounded-control bg-danger-tint px-3 py-2 text-small text-danger"
        >
          {t('pf.hidden')} {product.hiddenReason}
        </p>
      )}
      {banner && (
        <p
          role="alert"
          className="mb-4 rounded-control bg-danger-tint px-3 py-2 text-small text-danger"
        >
          {banner}
        </p>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <div className="flex flex-col gap-5">
          <FormField label={t('pf.title')} error={fe.title?.message}>
            {(a) => <Input {...a} {...register('title')} placeholder="Schneider MCB 32A" />}
          </FormField>
          <FormField label={t('filters.category')} error={fe.categoryId?.message}>
            {(a) => (
              <Select
                {...a}
                {...register('categoryId')}
                placeholder={t('pf.chooseCategory')}
                options={catOptions}
              />
            )}
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label={t('product.brand')} optional error={fe.brand?.message}>
              {(a) => <Input {...a} {...register('brand')} />}
            </FormField>
            <FormField label={t('product.model')} optional error={fe.model?.message}>
              {(a) => <Input {...a} {...register('model')} />}
            </FormField>
          </div>
          <FormField label={t('product.description')} optional error={fe.description?.message}>
            {(a) => <Textarea {...a} {...register('description')} rows={6} />}
          </FormField>

          <fieldset>
            <legend className="text-label text-ink">{t('product.specs')}</legend>
            <p className="text-small text-muted">{t('pf.specsHint')}</p>
            <div className="mt-3 flex flex-col gap-2">
              {specs.fields.map((f, i) => (
                <div key={f.id} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                  <Input
                    aria-label={t('pf.specName', { n: i + 1 })}
                    placeholder={t('pf.specNamePh')}
                    invalid={Boolean(fe.specs?.[i]?.key)}
                    {...register(`specs.${i}.key`)}
                  />
                  <Input
                    aria-label={t('pf.specValue', { n: i + 1 })}
                    placeholder={t('pf.specValuePh')}
                    invalid={Boolean(fe.specs?.[i]?.value)}
                    {...register(`specs.${i}.value`)}
                  />
                  <IconButton label={t('pf.removeSpec')} onClick={() => specs.remove(i)}>
                    <X size={16} strokeWidth={1.75} />
                  </IconButton>
                  {(fe.specs?.[i]?.key || fe.specs?.[i]?.value) && (
                    <p className="col-span-3 text-small text-danger">
                      {fe.specs?.[i]?.key?.message ?? fe.specs?.[i]?.value?.message}
                    </p>
                  )}
                </div>
              ))}
            </div>
            {specs.fields.length < 20 && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                icon={<Plus size={16} strokeWidth={1.75} />}
                onClick={() => specs.append({ key: '', value: '' })}
              >
                {t('pf.addSpec')}
              </Button>
            )}
          </fieldset>
        </div>

        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end lg:grid-cols-1 lg:items-stretch">
            <FormField label={t('pf.price')} error={fe.price?.message}>
              {(a) => (
                <Input
                  {...a}
                  {...register('price')}
                  inputMode="decimal"
                  prefix="ETB"
                  className="tabular"
                />
              )}
            </FormField>
            <Checkbox
              label={t('product.negotiable')}
              className="sm:mb-2.5 lg:mb-0"
              {...register('isNegotiable')}
            />
          </div>
          <FormField label={t('product.condition')} error={fe.condition?.message}>
            {(a) => (
              <Select
                {...a}
                {...register('condition')}
                options={(['new', 'used', 'refurbished'] as const).map((c) => ({
                  value: c,
                  label: t(`condition.${c}`),
                }))}
              />
            )}
          </FormField>
          <FormField label={t('pf.stock')} error={fe.stockStatus?.message}>
            {(a) => (
              <Select
                {...a}
                {...register('stockStatus')}
                options={(['in_stock', 'low_stock', 'out_of_stock'] as const).map((c) => ({
                  value: c,
                  label: t(`stock.${c}`),
                }))}
              />
            )}
          </FormField>
          <div className="grid grid-cols-2 gap-5">
            <FormField label={t('pf.quantity')} optional error={fe.quantity?.message}>
              {(a) => <Input {...a} {...register('quantity')} inputMode="numeric" />}
            </FormField>
            <FormField label={t('pf.warranty')} optional error={fe.warrantyMonths?.message}>
              {(a) => <Input {...a} {...register('warrantyMonths')} inputMode="numeric" />}
            </FormField>
          </div>
          {product ? (
            <ImageManager product={product} />
          ) : (
            <PendingPhotoManager
              files={pendingPhotos}
              onChange={setPendingPhotos}
              disabled={busy}
            />
          )}
        </div>
      </div>

      <div
        className={cn(
          'sticky z-20 -mx-4 mt-10 border-t border-line bg-surface/95 py-3 backdrop-blur supports-[backdrop-filter]:bg-surface/80 md:-mx-8',
          'bottom-0 max-md:bottom-[66px]',
        )}
      >
        <div className="flex flex-wrap items-center justify-end gap-2 px-4 md:px-8">
          {formState.isDirty && (
            <span className="mr-auto text-small text-muted">{t('pf.unsaved')}</span>
          )}
          <Link to="/dashboard/products" className="px-3 text-small text-ink-soft hover:underline">
            {t('common.cancel')}
          </Link>
          {publishFlow && (
            <Button
              type="button"
              variant="secondary"
              loading={busy}
              onClick={() => void save('draft')()}
            >
              {t('pf.saveDraft')}
            </Button>
          )}
          {publishFlow ? (
            <Button type="submit" loading={busy}>
              {t('pf.publish')}
            </Button>
          ) : (
            <Button type="submit" loading={busy}>
              {t('pf.save')}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}

function filterImageFiles(
  list: FileList | null,
  max: number,
  toast: ReturnType<typeof useToast>,
  t: TFunction,
) {
  const files = [...(list ?? [])].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return [] as File[];
  const tooBig = files.find((f) => f.size > MAX_MB * 1024 * 1024);
  if (tooBig) {
    toast(t('pf.tooBig', { name: tooBig.name, mb: MAX_MB }), 'danger');
    return [];
  }
  if (files.length > max) {
    toast(t('pf.tooMany', { n: MAX_IMAGES }), 'danger');
    return files.slice(0, max);
  }
  return files;
}

function UploadAddButton({
  label,
  progress,
  disabled,
  onClick,
  className,
}: {
  label: string;
  progress: number | null;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
}) {
  const idle = progress === null && !disabled;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || progress !== null}
      className={cn(
        'flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-control border border-dashed border-line bg-canvas text-small text-muted transition-colors hover:border-ink hover:text-ink',
        idle && 'animate-[upload-glow_2.2s_ease-in-out_infinite]',
        className,
      )}
    >
      <ImagePlus
        size={22}
        strokeWidth={1.75}
        className={cn(idle && 'animate-[upload-icon-bob_2.2s_ease-in-out_infinite]')}
      />
      <span>{progress !== null ? `${progress}%` : label}</span>
    </button>
  );
}

function PendingPhotoManager({
  files,
  onChange,
  disabled,
}: {
  files: File[];
  onChange: (f: File[]) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);

  useEffect(() => {
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(next);
    return () => next.forEach((p) => URL.revokeObjectURL(p.url));
  }, [files]);

  const left = MAX_IMAGES - files.length;
  const onFiles = (list: FileList | null) => {
    if (input.current) input.current.value = '';
    const picked = filterImageFiles(list, left, toast, t);
    if (picked.length) onChange([...files, ...picked]);
  };

  return (
    <fieldset>
      <legend className="text-label text-ink">{t('pf.photos')}</legend>
      <p className="text-small text-muted">{t('pf.photosHint', { n: MAX_IMAGES, mb: MAX_MB })}</p>
      <p className="mt-1 text-small text-muted">{t('pf.photosPendingHint')}</p>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {previews.map(({ file, url }) => (
          <li
            key={`${file.name}-${file.size}-${file.lastModified}`}
            className="relative aspect-square overflow-hidden rounded-control bg-canvas ring-2 ring-volt/30"
          >
            <img src={url} alt="" className="size-full object-cover" />
            <button
              type="button"
              aria-label={t('pf.deletePhoto')}
              className="absolute top-1 right-1 rounded-full bg-ink/75 p-1 text-white"
              disabled={disabled}
              onClick={() => onChange(files.filter((f) => f !== file))}
            >
              <X size={14} />
            </button>
          </li>
        ))}
        {left > 0 && (
          <li>
            <UploadAddButton
              label={t('pf.addPhotos')}
              progress={null}
              disabled={disabled}
              onClick={() => input.current?.click()}
            />
          </li>
        )}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => onFiles(e.target.files)}
      />
    </fieldset>
  );
}

function ImageManager({ product }: { product: OwnProduct }) {
  const { t } = useTranslation();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [reorder] = useReorderImagesMutation();
  const [remove, removeState] = useDeleteImageMutation();
  const images = product.images; // server order: cover first, then position
  const left = MAX_IMAGES - images.length;

  const onFiles = async (list: FileList | null) => {
    if (input.current) input.current.value = '';
    const files = filterImageFiles(list, left, toast, t);
    if (!files.length) return;
    setProgress(0);
    try {
      await upload(
        `/shop/products/${product.id}/images`,
        'images',
        files,
        ['OwnProduct', 'Product'],
        setProgress,
      );
      toast(t('pf.uploaded'), 'success');
    } catch (e) {
      toast(errorMessage(e, t('pf.uploadFailed')), 'danger');
    } finally {
      setProgress(null);
    }
  };

  const persist = async (list: ProductImage[], coverId?: string) => {
    try {
      await reorder({
        id: product.id,
        imageIds: list.map((i) => i.id),
        coverId: coverId ?? list[0]?.id,
      }).unwrap();
    } catch (e) {
      toast(errorMessage(e), 'danger');
    }
  };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m!);
    void persist(next);
  };

  return (
    <fieldset>
      <legend className="text-label text-ink">{t('pf.photos')}</legend>
      <p className="text-small text-muted">{t('pf.photosHint', { n: MAX_IMAGES, mb: MAX_MB })}</p>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {images.map((img, i) => (
          <li
            key={img.id}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag !== null) move(drag, i);
              setDrag(null);
            }}
            className={cn(
              'group relative aspect-square cursor-grab overflow-hidden rounded-control bg-canvas',
              drag === i && 'opacity-50',
              i === 0 && 'ring-2 ring-volt',
            )}
          >
            <img src={cloudinaryThumb(img.url, 240)} alt="" className="size-full object-cover" />
            {i === 0 && (
              <span className="absolute top-1 left-1 rounded bg-volt px-1.5 text-[11px] font-medium text-volt-ink">
                {t('pf.cover')}
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/70 p-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
              <button
                type="button"
                aria-label={t('pf.moveLeft')}
                className="rounded p-1 text-white disabled:opacity-30"
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowLeft size={14} />
              </button>
              {i !== 0 && (
                <button
                  type="button"
                  aria-label={t('pf.makeCover')}
                  className="rounded p-1 text-white"
                  onClick={() =>
                    void persist([img, ...images.filter((x) => x.id !== img.id)], img.id)
                  }
                >
                  <Star size={14} />
                </button>
              )}
              <button
                type="button"
                disabled={removeState.isLoading && removeState.originalArgs?.imageId === img.id}
                aria-label={t('pf.deletePhoto')}
                className="rounded p-1 text-white"
                onClick={() =>
                  void remove({ id: product.id, imageId: img.id })
                    .unwrap()
                    .catch((e: unknown) => toast(errorMessage(e), 'danger'))
                }
              >
                {removeState.isLoading && removeState.originalArgs?.imageId === img.id ? (
                  <Loader2 size={14} className="animate-spin" aria-hidden />
                ) : (
                  <Trash2 size={14} />
                )}
              </button>
              <button
                type="button"
                aria-label={t('pf.moveRight')}
                className="rounded p-1 text-white disabled:opacity-30"
                disabled={i === images.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowRight size={14} />
              </button>
            </div>
          </li>
        ))}
        {left > 0 && (
          <li>
            <UploadAddButton
              label={t('pf.addPhotos')}
              progress={progress}
              onClick={() => input.current?.click()}
            />
          </li>
        )}
      </ul>
      {progress !== null && (
        <div
          className="mt-2 h-1 overflow-hidden rounded-full bg-canvas"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('pf.uploading')}
        >
          <div className="h-full bg-ink transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(e) => void onFiles(e.target.files)}
      />
    </fieldset>
  );
}
