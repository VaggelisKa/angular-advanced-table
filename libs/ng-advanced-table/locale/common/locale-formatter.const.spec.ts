import type { MockInstance } from 'vitest';

import { SHIPPED_TABLE_LOCALES } from '../test-helpers/shipped-locales.helper';
import { DEFAULT_NUMBER_FORMATTER, GROUP_SEPARATORS } from './locale-formatter.const';

const formatWithIntl = (value: number, locale?: string): string => new Intl.NumberFormat(locale).format(value);

const CHROMIUM_SOURCE = String(Intl.NumberFormat);

/** The replacement writes no separators. `source` is what it returns as its source text. */
const replaceNumberFormat = (source: string): MockInstance =>
  Object.assign(
    vi.spyOn(Intl, 'NumberFormat').mockImplementation(
      class {
        public readonly format = String;
      } as unknown as typeof Intl.NumberFormat
    ),
    { toString: () => source }
  );

describe('FEATURE: shared default number formatter', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GIVEN: the default locale-aware number formatter', () => {
    describe('WHEN: formatting with an explicit locale', () => {
      const intl = DEFAULT_NUMBER_FORMATTER(1234.5, undefined, 'en-US');

      it('THEN: it uses the locale-specific separators', () => {
        expect(intl).toBe('1,234.5');
      });
    });

    describe('WHEN: a different locale is supplied', () => {
      const intl = DEFAULT_NUMBER_FORMATTER(1234.5, undefined, 'de-DE');

      it('THEN: it uses the locale-specific separators', () => {
        expect(intl).toBe('1.234,5');
      });
    });

    describe('WHEN: formatting options are supplied', () => {
      const intl = DEFAULT_NUMBER_FORMATTER(1234.5, { maximumFractionDigits: 0 }, 'en-US');

      it('THEN: it passes the options through to Intl', () => {
        expect(intl).toBe('1,235');
      });
    });

    describe('WHEN: a shipped locale formats a whole number below 1,000', () => {
      // Every shipped id, as registered, in another case, and with each region that has its own
      // number data.
      const localeIds = [
        ...Object.keys(SHIPPED_TABLE_LOCALES),
        ...['EN', 'en-US', 'en-us', 'en-GB', 'en-IN', 'en-ZA', 'en-CH', 'en-AT', 'en-AE', 'en-PK'],
        ...['da-DK', 'da-GL', 'fi-FI', 'nb-NO', 'nb-SJ', 'no-NO', 'sv-SE', 'sv-FI', 'sv-AX']
      ];

      it('THEN: it returns the text Intl returns, without creating a formatter', () => {
        const values = Array.from({ length: 1000 }, (_, value) => value);
        const expected = localeIds.map((locale) => {
          const formatter = new Intl.NumberFormat(locale);

          return values.map((value) => formatter.format(value));
        });
        const numberFormat = vi.spyOn(Intl, 'NumberFormat');

        try {
          const actual = localeIds.map((locale) => values.map((value) => DEFAULT_NUMBER_FORMATTER(value, undefined, locale)));

          expect(numberFormat).not.toHaveBeenCalled();
          expect(actual).toStrictEqual(expected);
        } finally {
          numberFormat.mockRestore();
        }
      });
    });

    describe('WHEN: a shipped locale formats a whole number from 1,000 on', () => {
      const localeIds = new Set([
        ...Object.keys(SHIPPED_TABLE_LOCALES),
        ...GROUP_SEPARATORS.flatMap(([, locales]) => locales),
        ...['EN', 'en-US', 'da-DK', 'no-NO', 'sv-FI']
      ]);
      const values = [1000, 1234, 9999, 10_000, 100_000, 999_999, 1_000_000, 12_345_678, 1_234_567_890, Number.MAX_SAFE_INTEGER];

      it.each([...localeIds])('THEN: it groups the digits as Intl does for %s, without creating a formatter', (locale) => {
        const expected = values.map((value) => formatWithIntl(value, locale));
        const numberFormat = replaceNumberFormat(CHROMIUM_SOURCE);
        const actual = values.map((value) => DEFAULT_NUMBER_FORMATTER(value, undefined, locale));

        expect(numberFormat).not.toHaveBeenCalled();
        expect(actual).toStrictEqual(expected);
      });
    });

    describe('WHEN: the locale data behind Intl may differ from that of Chromium', () => {
      it.each([
        ['WebKit and Firefox', 'function NumberFormat() {\n    [native code]\n}'],
        ['a proxy around the built-in formatter', String(new Proxy(Intl.NumberFormat, {}))],
        ['a formatter of the app', 'class NumberFormat {}']
      ])('THEN: it formats from 1,000 on through Intl for %s', (_name, source) => {
        const numberFormat = replaceNumberFormat(source);

        expect(DEFAULT_NUMBER_FORMATTER(1000, undefined, 'en')).toBe('1000');
        expect(numberFormat).toHaveBeenCalledExactlyOnceWith('en', undefined);
      });

      it('THEN: it formats from 1,000 on through Intl on a server', () => {
        vi.stubGlobal('window', undefined);
        replaceNumberFormat(CHROMIUM_SOURCE);

        expect(DEFAULT_NUMBER_FORMATTER(1000, undefined, 'da')).toBe('1000');
      });
    });

    describe('WHEN: the number or locale needs localized digits, signs or separators', () => {
      it.each([
        [1234567, 'en-IN'],
        [1000, 'en-CH'],
        [1000, 'en-ZA'],
        [1000, 'en-DK'],
        [1000, 'de'],
        [1000, 'es'],
        [1000, 'en-u-nu-arab'],
        [1000, undefined],
        [-1000, 'da'],
        [1000.5, 'en'],
        [1e21, 'en'],
        [-1, 'sv'],
        [-0, 'en'],
        [0.5, 'da'],
        [Number.NaN, 'fi'],
        [Number.POSITIVE_INFINITY, 'en'],
        [50, 'ar-EG'],
        [50, 'fa'],
        [50, 'mr'],
        [50, 'en-u-nu-arab'],
        [50, 'da-DK-u-nu-deva'],
        [50, undefined]
      ])('THEN: it formats %s for %s through Intl', (value, locale) => {
        expect(DEFAULT_NUMBER_FORMATTER(value, undefined, locale)).toBe(formatWithIntl(value, locale));
      });

      it('THEN: it keeps non-Latin digits and rejects malformed ids as Intl does', () => {
        expect(DEFAULT_NUMBER_FORMATTER(50, undefined, 'ar-EG')).toBe('٥٠');
        expect(DEFAULT_NUMBER_FORMATTER(50, undefined, 'en-u-nu-arab')).toBe('٥٠');
        expect(() => DEFAULT_NUMBER_FORMATTER(50, undefined, 'en_US')).toThrow(RangeError);
      });
    });

    describe('WHEN: options apply to a small number', () => {
      it('THEN: it passes the options through to Intl', () => {
        expect(DEFAULT_NUMBER_FORMATTER(5, { minimumFractionDigits: 2 }, 'da')).toBe('5,00');
      });
    });
  });
});
