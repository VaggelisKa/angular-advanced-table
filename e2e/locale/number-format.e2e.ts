import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

type LocaleFormatter = {
  readonly formatNumber: (value: number, options: undefined, locale: string) => string;
  readonly groupSeparators: readonly (readonly [separator: string, locales: readonly string[]])[];
};

const FORMATTER = '../../libs/ng-advanced-table/locale/common/locale-formatter.const.ts';
const VALUES = [0, 999, 1000, 1234, 9999, 10_000, 100_000, 999_999, 1_000_000, 12_345_678, Number.MAX_SAFE_INTEGER];

test.describe('FEATURE: Numbers in generated table text', () => {
  test.describe('GIVEN: the locales whose whole numbers are written without Intl', () => {
    // The unit test compares with the locale data of Node. Chrome can get new data before Node does.
    test.describe('WHEN: the library formats numbers in Chrome', () => {
      test('THEN: it writes what Intl writes, without using Intl', async ({ page }, { file }) => {
        const source = await readFile(resolve(dirname(file), FORMATTER), 'utf8');
        const { outputText } = transpileModule(
          `${source}\nexport { DEFAULT_NUMBER_FORMATTER as formatNumber, GROUP_SEPARATORS as groupSeparators };`,
          { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ESNext } }
        );

        const { actual, expected, uses } = await page.evaluate(
          async ([script, values]) => {
            const url = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
            const { formatNumber, groupSeparators } = (await import(url)) as LocaleFormatter;
            const locales = groupSeparators.flatMap(([, ids]) => ids);
            const write = (format: (value: number, locale: string) => string): string[] =>
              locales.flatMap((locale) => values.map((value) => `${locale} ${format(value, locale)}`));
            const written = { expected: write((value, locale) => new Intl.NumberFormat(locale).format(value)), uses: 0 };

            // A replaced constructor would send every number through Intl.
            Object.defineProperty(Intl.NumberFormat.prototype, 'format', {
              get: () => {
                written.uses++;

                return String;
              }
            });

            return { actual: write((value, locale) => formatNumber(value, undefined, locale)), ...written };
          },
          [outputText, VALUES] as const
        );

        expect(actual).toStrictEqual(expected);
        expect(actual).toContain('da 1.000');
        expect(uses).toBe(0);
      });
    });
  });
});
