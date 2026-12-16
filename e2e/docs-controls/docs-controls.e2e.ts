import { expect, test } from '@playwright/test';

import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Sharing documentation', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.setViewportSize({ width: 320, height: 780 });
  });

  test.describe('GIVEN: a phone showing the Quick start guide', () => {
    test.describe('WHEN: copying a deep link and the starter component', () => {
      test('THEN: it copies the canonical URL and the unmodified source separately', async ({ page }) => {
        await page.goto('/docs/quick-start?from=search');
        await waitForHydration(page);
        const initialUrl = page.url();
        const link = page.getByTestId('docs-link-first-table');

        await test.step('THEN: copying the section keeps the reader in place', async () => {
          await expect(page.getByTestId('mobile-product')).toHaveText('Angular Advanced Table');
          await expect(link).toHaveAccessibleName('Copy link to First table');
          await link.press('Enter');
          await expect(link).toHaveAccessibleName('Copied link to First table');
          await expect(link).toBeFocused();
          expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(
            new URL('/docs/quick-start#first-table', initialUrl).href
          );
          await expect(page).toHaveURL(initialUrl);
        });

        await test.step('THEN: wrapping the starter does not alter clipboard contents', async () => {
          await page.getByTestId('starter-toggle').press('Enter');
          const wrap = page.getByTestId('docs-wrap-first-table-1');
          const copy = page.getByTestId('docs-copy-first-table-1');
          const source = page.getByTestId('docs-source-first-table-1');
          const scroll = page.getByTestId('docs-scroll-first-table-1');
          const expected = await source.textContent();

          await expect(wrap).toHaveAttribute('aria-pressed', 'true');
          await wrap.press('Space');
          await expect(scroll).toHaveAttribute('tabindex', '0');
          await wrap.press('Space');
          await expect(scroll).not.toHaveAttribute('tabindex', '0');
          await expect(copy).toHaveAccessibleName('Copy positions-table.ts');
          await copy.press('Space');
          await expect(copy).toHaveAccessibleName('Copied positions-table.ts');
          expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(expected?.trimEnd());
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
        });
      });
    });
  });

  test.describe('GIVEN: a live example with several source files', () => {
    test.describe('WHEN: wrapping and copying the template', () => {
      test('THEN: it preserves formatting and only confirms the copied file', async ({ page }) => {
        await page.goto('/docs/pagination');
        await waitForHydration(page);
        await page.getByTestId('docs-example-pagination-code-tab').click();
        const panel = 'docs-example-pagination-html-panel';
        const source = page.getByTestId(`${panel}-source`);
        const copy = page.getByTestId(`${panel}-copy`);
        const overflow = async (): Promise<number> => source.evaluate((el) => el.scrollWidth - el.clientWidth);

        await test.step('THEN: wrapping removes horizontal overflow and leaves the text intact', async () => {
          const expected = await source.textContent();

          await expect.poll(overflow).toBeGreaterThan(0);
          await page.getByTestId(`${panel}-wrap`).press('Enter');
          await expect.poll(overflow).toBe(0);
          await copy.press('Enter');
          await expect(copy).toHaveAccessibleName('Copied Client and manual pagination — pagination.html');
          expect(await page.evaluate(async () => navigator.clipboard.readText())).toBe(expected);
        });

        await test.step('THEN: the next file inherits wrapping and has its own copy action', async () => {
          await page.getByTestId('docs-example-pagination-ts-tab').click();
          await expect(page.getByTestId('docs-example-pagination-ts-panel-copy')).toHaveAccessibleName(
            'Copy Client and manual pagination — pagination.ts'
          );
          await expect(page.getByTestId('docs-example-pagination-ts-panel-wrap')).toHaveAttribute('aria-pressed', 'true');
        });
      });
    });
  });
});
