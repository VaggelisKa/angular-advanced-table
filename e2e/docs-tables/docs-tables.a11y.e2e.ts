import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Keyboard access to wide documentation tables', () => {
  test.describe('GIVEN: a narrow Quick start viewport', () => {
    test.describe('WHEN: a reader uses ArrowRight and then expands the viewport', () => {
      test('THEN: the table scrolls and only needs a tab stop while overflowing', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/docs/quick-start#authoring-defaults');
        await waitForHydration(page);

        const table = page.getByTestId('docs-table-scroll').filter({ hasText: 'Table identity' });

        await expect(table).toHaveAttribute('tabindex', '0');
        await expect(table).toHaveAccessibleName(/.+/u);
        await table.press('ArrowRight');
        await expect.poll(async () => table.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
        await expectNoAxeViolations(page, '[data-testid="docs-table-scroll"]');

        await page.setViewportSize({ width: 1440, height: 900 });
        await expect(table).not.toHaveAttribute('tabindex');
      });
    });
  });
});
