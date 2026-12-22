import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Plain and formatted cells in a static table', () => {
  test.describe('GIVEN: orders with customer names and interactive actions', () => {
    test.describe('WHEN: the static view is sorted and its row headers are pinned', () => {
      test('THEN: native semantics and keyboard actions follow the displayed record', async ({ page }) => {
        await page.goto('/examples/table-to-static');
        await waitForHydration(page);
        await page.getByTestId('view-toggle-static').press('Enter');

        const table = page.getByTestId('nat-table-static');
        const rows = table.getByTestId('nat-table-row');
        const first = rows.first();

        await expect(table).toHaveRole('table');
        await expect(table).toHaveAccessibleName('Orders static table sharing state with the grid view');
        await expect(rows).toHaveCount(12);
        await expect(first.getByTestId('nat-table-cell-customer')).toHaveText('Summit Crest');

        await page.getByTestId('sort-customer').press('Enter');
        await page.getByTestId('pin-toggle-order').press('Space');
        await expect(first.getByTestId('nat-table-cell-customer')).toHaveText('Beacon Tech');
        await expect(first.getByTestId('nat-table-cell-id')).toHaveRole('rowheader');
        await expect(first.getByTestId('nat-table-cell-id')).toHaveCSS('inset-inline-start', '0px');

        const action = first.getByTestId('view-order');

        await expect(action).toHaveAccessibleName('View order ord-10001');
        await action.focus();
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('last-viewed-order')).toContainText('ord-10001');
        await page.keyboard.press('Tab');
        await expect(rows.nth(1).getByTestId('view-order')).toBeFocused();
        await expectNoAxeViolations(page, '[data-testid="nat-table-static-region"]');
      });
    });
  });
});
