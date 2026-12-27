import { SHIPPED_TABLE_LOCALES } from '../test-helpers/shipped-locales.helper';
import { DEFAULT_NUMBER_FORMATTER } from './locale-formatter.const';

const formatWithIntl = (value: number, locale?: string): string => new Intl.NumberFormat(locale).format(value);

describe('FEATURE: shared default number formatter', () => {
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

    describe('WHEN: the number or locale needs localized digits, signs or separators', () => {
      it.each([
        [1000, 'en'],
        [1000, 'da'],
        [12345, 'sv'],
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
