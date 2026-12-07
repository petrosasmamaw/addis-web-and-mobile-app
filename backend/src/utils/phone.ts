/**
 * Ethiopian mobile numbers. Accepts 09XXXXXXXX, 07XXXXXXXX, 9XXXXXXXX, 7XXXXXXXX,
 * +2519XXXXXXXX, 2519XXXXXXXX (and the 7 forms), with spaces or dashes.
 * Returns the stored form +251[79]XXXXXXXX, or null when invalid.
 */
export function normalizeEthiopianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-().]/g, '');
  const match =
    /^\+?251([79]\d{8})$/.exec(digits) ?? /^0([79]\d{8})$/.exec(digits) ?? /^([79]\d{8})$/.exec(digits);
  return match ? `+251${match[1]}` : null;
}
