import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Static table accessibility', () => {
  test.describe('GIVEN: plain customer names beside formatted order statuses', () => {
    test.describe('WHEN: focus moves into a sorted row with a Ready badge', () => {
      test('THEN: it has no WCAG A/AA violations with the row highlight visible', async ({ page }) => {
        await page.goto('/examples/table-to-static');
        await waitForHydration(page);
        await page.getByTestId('view-toggle-static').press('Enter');
        await page.getByTestId('sort-customer').press('Enter');
        await page.getByTestId('pin-toggle-order').press('Space');

        const row = page.getByTestId('nat-table-row').filter({ hasText: /ord-10009/i });

        await test.step('THEN: keyboard focus highlights the row containing the status badge', async () => {
          await expect(page.getByTestId('sort-customer')).toHaveAttribute('aria-pressed', 'true');
          await expect(page.locator('[data-testid="nat-table-row"]:first-child').getByTestId('nat-table-cell-customer')).toHaveText(
            'Beacon Tech'
          );
          await expect(row.getByTestId('nat-table-cell-id')).toHaveCSS('inset-inline-start', '0px');
          await row.getByTestId('view-order').press('Enter');
          await expect(row.getByTestId('view-order')).toBeFocused();
          await expect(row.getByTestId('nat-table-cell-status')).toHaveText('Ready');
        });

        await test.step('THEN: axe checks the complete static table region', async () => {
          // The showcase fades in above the table. Axe needs the final foreground
          // and background colors, including the row's focus highlight.
          await page.evaluate(async () => {
            await Promise.allSettled(document.getAnimations().map(async (animation) => animation.finished));
          });
          await expectNoAxeViolations(page, '[data-testid="nat-table-static-region"]');
        });
      });
    });
  });
});
