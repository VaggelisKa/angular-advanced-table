import { expect, test } from '@playwright/test';

import { waitForHydration } from '../support/hydration';

test.describe('FEATURE: Plain and formatted cells in a static table', () => {
  test.describe('GIVEN: orders with customer names and interactive actions', () => {
    test.describe('WHEN: the static view is sorted and its row headers are pinned', () => {
      test('THEN: it keeps native semantics and keyboard actions tied to the displayed record', async ({ page }) => {
        await page.goto('/examples/table-to-static');
        await waitForHydration(page);
        await page.getByTestId('view-toggle-static').press('Enter');

        const table = page.getByTestId('nat-table-static');
        const first = table.locator('[data-testid="nat-table-row"]:first-child');

        await test.step('THEN: the table has its native role, name and initial customer', async () => {
          await expect(table).toHaveRole('table');
          await expect(table).toHaveAccessibleName('Orders static table sharing state with the grid view');
          await expect(table.getByTestId('nat-table-row')).toHaveCount(12);
          await expect(first.getByTestId('nat-table-cell-customer')).toHaveText('Summit Crest');
        });

        await test.step('THEN: the first customer changes and the row header stays pinned', async () => {
          await page.getByTestId('sort-customer').press('Enter');
          await page.getByTestId('pin-toggle-order').press('Space');
          await expect(first.getByTestId('nat-table-cell-customer')).toHaveText('Beacon Tech');
          await expect(first.getByTestId('nat-table-cell-id')).toHaveRole('rowheader');
          await expect(first.getByTestId('nat-table-cell-id')).toHaveCSS('inset-inline-start', '0px');
        });

        await test.step('THEN: Enter opens the sorted order and Tab reaches the next row action', async () => {
          const action = first.getByTestId('view-order');

          await expect(action).toHaveAccessibleName('View order ord-10001');
          await action.press('Enter');
          await expect(page.getByTestId('last-viewed-order')).toContainText('ord-10001');
          await page.keyboard.press('Tab');
          await expect(table.locator('[data-testid="nat-table-row"]:nth-child(2)').getByTestId('view-order')).toBeFocused();
        });
      });
    });
  });
});
