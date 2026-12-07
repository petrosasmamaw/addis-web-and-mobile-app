/** URL slug: lowercase ascii words joined by "-". Text with no latin characters falls back to "item". */
export function slugify(input: string, maxLength = 100): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  return slug || 'item';
}

/** slugify(base), then "-2", "-3"... until `exists` says it is free. The UNIQUE index is the final guard. */
export async function uniqueSlug(
  base: string,
  exists: (slug: string) => Promise<boolean>,
  maxLength = 100,
): Promise<string> {
  const root = slugify(base, maxLength - 6);
  let slug = root;
  for (let n = 2; await exists(slug); n++) slug = `${root}-${n}`;
  return slug;
}
