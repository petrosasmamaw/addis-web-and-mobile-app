import { z } from 'zod';
import { boolQuery, opt, pageQuery, text } from '../../utils/schemas.js';

export const CONDITIONS = ['new', 'used', 'refurbished'] as const;
export const STOCK_STATUSES = ['in_stock', 'low_stock', 'out_of_stock'] as const;
export const PRODUCT_STATUSES = ['draft', 'published', 'archived', 'hidden'] as const;
/** What a shop may set. `hidden` is admin-only. */
export const SHOP_STATUSES = ['draft', 'published', 'archived'] as const;
export const SORTS = ['newest', 'price_asc', 'price_desc', 'popular', 'random'] as const;

const MAX_PRICE = 9_999_999_999.99; // numeric(12,2)

const price = z
  .number('Price is required')
  .min(0, 'Price cannot be negative')
  .max(MAX_PRICE, 'Price is too large')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'Price can have at most 2 decimals');

export const specsSchema = z
  .record(
    z.string().min(1, 'Specification name is required').max(60, 'Specification name must be at most 60 characters'),
    z.string().trim().min(1, 'Specification value is required').max(200, 'Specification value must be at most 200 characters'),
  )
  .refine((o) => Object.keys(o).length <= 20, 'At most 20 specifications');

const productFields = {
  title: text(3, 200, 'Title'),
  categoryId: z.number('Category is required').int().positive(),
  brand: opt(text(1, 80, 'Brand')),
  model: opt(text(1, 80, 'Model')),
  price,
  isNegotiable: z.boolean().optional(),
  condition: z.enum(CONDITIONS, 'Condition is required'),
  stockStatus: z.enum(STOCK_STATUSES, 'Availability is required'),
  quantity: opt(z.number().int().min(0).max(1_000_000)),
  warrantyMonths: opt(z.number().int().min(0).max(240)),
  description: opt(text(1, 5000, 'Description')),
  specs: specsSchema.optional(),
  status: z.enum(SHOP_STATUSES).optional(),
};

export const createProductSchema = z.strictObject(productFields);
export const updateProductSchema = z.strictObject(productFields).partial();
export type CreateProductInput = z.output<typeof createProductSchema>;
export type UpdateProductInput = z.output<typeof updateProductSchema>;

export const reorderImagesSchema = z.strictObject({
  imageIds: z.array(z.uuid()).min(1).max(50).refine((ids) => new Set(ids).size === ids.length, 'Duplicate image id'),
  coverId: z.uuid().optional(),
});

/** Optional query text: "" is the same as not sent. */
const optString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

/** Public lists cap `limit` at 50 instead of rejecting it (infinite scroll clients may ask for more). */
const catalogPage = {
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .default(20)
    .transform((v) => Math.min(v, 50)),
};

export const catalogQuery = z
  .object({
    q: optString(100),
    category: optString(120),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    brand: optString(80),
    condition: z.enum(CONDITIONS).optional(),
    inStock: boolQuery.optional(),
    shop: optString(180),
    city: optString(80),
    sort: z.enum(SORTS).optional(),
    /** Shuffle key for sort=random: the same seed keeps the order stable across pages. */
    seed: z.coerce.number().int().min(0).max(2147483647).optional(),
    ...catalogPage,
  })
  .refine((f) => f.minPrice === undefined || f.maxPrice === undefined || f.minPrice <= f.maxPrice, {
    path: ['minPrice'],
    message: 'Minimum price is above the maximum price',
  });
export type CatalogQuery = z.output<typeof catalogQuery>;

export const ownListQuery = pageQuery.extend({
  q: optString(100),
  status: z.enum(PRODUCT_STATUSES).optional(),
});
export type OwnListQuery = z.output<typeof ownListQuery>;

export { catalogPage };
