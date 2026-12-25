/**
 * The shipped locales, with an optional region. All of them write whole
 * numbers below 1,000 as plain ASCII digits. Extensions such as
 * `en-u-nu-arab` can change the digits, so they do not match.
 */
const PLAIN_DIGIT_LOCALE = /^(?:da|en|fi|nb|no|sv)(?:-[a-z]{2})?$/i;

/**
 * Whether `Intl` would return the digits unchanged. The first
 * `Intl.NumberFormat` on a page is slow to create, which would be a large
 * part of opening a small table just to write its row and column counts.
 */
const isPlainNumber = (value: number, options?: Intl.NumberFormatOptions, locale?: string): boolean =>
  options === undefined &&
  locale !== undefined &&
  Number.isInteger(value) &&
  value < 1000 &&
  // `Intl` keeps the sign of -0.
  (value > 0 || Object.is(value, 0)) &&
  PLAIN_DIGIT_LOCALE.test(locale);

/** Default locale-aware number formatter shared by every locale domain. */
export const DEFAULT_NUMBER_FORMATTER = (value: number, options?: Intl.NumberFormatOptions, locale?: string): string =>
  isPlainNumber(value, options, locale) ? String(value) : new Intl.NumberFormat(locale, options).format(value);
