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

        await test.step('THEN: the orders are sorted and the row header is pinned before focus enters the table', async () => {
          const first = page.locator('[data-testid="nat-table-row"]:first-child');

          await expect(first.getByTestId('nat-table-cell-customer')).toHaveText('Beacon Tech');
          await expect(row.getByTestId('nat-table-cell-id')).toHaveCSS('inset-inline-start', '0px');
        });

        await test.step('THEN: keyboard focus highlights the row containing the status badge', async () => {
          await row.getByTestId('view-order').press('Enter');
          await expect(row.getByTestId('view-order')).toBeFocused();
          await expect(row.getByTestId('nat-table-cell-status')).toHaveText('Ready');
        });

        await test.step('THEN: axe checks the complete static table region', async () => {
          await expectNoAxeViolations(page, '[data-testid="nat-table-static-region"]');
        });
      });
    });
  });
});
