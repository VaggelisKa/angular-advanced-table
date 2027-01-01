/**
 * The shipped locales, with an optional region. All of them write whole numbers below 1,000 as
 * plain ASCII digits. Extensions such as `en-u-nu-arab` can change the digits, so they do not
 * match.
 */
const PLAIN_DIGIT_LOCALE = /^(?:da|en|fi|nb|no|sv)(?:-[a-z]{2})?$/i;

/**
 * What `Intl` writes between groups of three digits in Chromium, and the locales that it does so
 * for, in lower case. Other regions can differ, as `en-IN` and `en-CH` do. The unit test and
 * `e2e/locale` compare every locale in this list with `Intl`.
 */
export const GROUP_SEPARATORS: readonly (readonly [separator: string, locales: readonly string[]])[] = [
  [',', ['en', 'en-us', 'en-gb']],
  ['.', ['da', 'da-dk']],
  ['\u00A0', ['fi', 'fi-fi', 'nb', 'nb-no', 'no', 'no-no', 'sv', 'sv-se', 'sv-fi']]
];

const CHROMIUM_NUMBER_FORMAT = 'function NumberFormat() { [native code] }';

/**
 * Whether `Intl` is known to write the separators above. Chromium ships its own locale data, a
 * server can lack it, and an app can replace `Intl.NumberFormat`. WebKit and Firefox write the
 * source of a built-in function on several lines, so they keep using `Intl`.
 */
const hasKnownSeparators = (): boolean => typeof window !== 'undefined' && String(Intl.NumberFormat) === CHROMIUM_NUMBER_FORMAT;

/**
 * The first `Intl.NumberFormat` on a page is slow to create, which would be a large part of opening
 * a small table just to write its row and column counts.
 */
const formatWithoutIntl = (value: number, locale: string): string | undefined => {
  // `Intl` keeps the sign of -0.
  if (!Number.isSafeInteger(value) || value < 0 || Object.is(value, -0)) {
    return undefined;
  }

  if (value < 1000) {
    return PLAIN_DIGIT_LOCALE.test(locale) ? String(value) : undefined;
  }

  const separator = GROUP_SEPARATORS.find(([, locales]) => locales.includes(locale.toLowerCase()))?.[0];

  return separator && hasKnownSeparators() ? String(value).replace(/\B(?=(?:\d{3})+$)/g, separator) : undefined;
};

export const DEFAULT_NUMBER_FORMATTER = (value: number, options?: Intl.NumberFormatOptions, locale?: string): string =>
  (options === undefined && locale !== undefined ? formatWithoutIntl(value, locale) : undefined) ??
  new Intl.NumberFormat(locale, options).format(value);
