import { expect, test } from '@playwright/test';

import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Documentation table reflow', () => {
  for (const width of [320, 390]) {
    test.describe(`GIVEN: Quick start at ${width}px`, () => {
      test.describe('WHEN: a reader pans the first reference table', () => {
        test('THEN: the article and second table stay aligned', async ({ page }) => {
          await page.setViewportSize({ width, height: 760 });
          await page.goto('/docs/quick-start');
          await waitForHydration(page);

          const regions = page.getByTestId('docs-table-scroll');
          const defaults = regions.filter({ hasText: 'Table identity' });
          const article = page.getByTestId('docs-article');

          await expect(defaults).toHaveAttribute('tabindex', '0');
          await expect(async () => {
            await defaults.hover();
            await page.mouse.wheel(186, 0);
            await expect.poll(async () => defaults.evaluate((element) => element.scrollLeft), { timeout: 1000 }).toBeGreaterThan(0);
          }).toPass({ timeout: 10000 });
          await expect(regions.filter({ hasText: 'latest' })).toHaveJSProperty('scrollLeft', 0);
          expect(await article.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
        });
      });
    });
  }
});
