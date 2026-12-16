import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { loadDocsExamplePreview } from '../support/docs-example';

test.describe('FEATURE: Global search accessibility', () => {
  test.describe('GIVEN: the search example is loaded', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/docs/filtering-search');
      await loadDocsExamplePreview(page, 'filtering-search', 'Consumer-owned search');
    });

    test.describe('WHEN: a query is typed and then cleared via the keyboard', () => {
      test('THEN: it filters rows to matches and restores all rows on clear', async ({ page }) => {
        await expect(page.getByRole('heading', { name: 'Consumer-owned search' })).toBeVisible();

        const table = page.getByRole('grid', { name: 'Search demo table' });
        const searchInput = page.getByTestId('table-search-input');

        await expect(searchInput).toBeVisible();

        // Initially we should have 6 rows (DEMO_DATA size)
        await expect(table.locator('tbody tr')).toHaveCount(6);

        await test.step('THEN: only the matching rows remain after typing "Security" via the keyboard', async () => {
          await searchInput.focus();
          await page.keyboard.type('Security');
          await page.keyboard.press('Enter');

          // Only 2 rows match "Security"
          await expect(table.locator('tbody tr')).toHaveCount(2);
        });

        await test.step('THEN: all rows are restored after clearing the query via the keyboard', async () => {
          await searchInput.focus();
          await page.keyboard.press('ControlOrMeta+A'); // Select all
          await page.keyboard.press('Backspace');
          await page.keyboard.press('Enter');

          // All 6 rows are back
          await expect(table.locator('tbody tr')).toHaveCount(6);
        });
      });
    });

    test.describe('WHEN: the filter changes the number of visible rows', () => {
      test('THEN: it announces the count for the current query, including empty and cleared results', async ({ page }) => {
        const input = page.getByTestId('table-search-input');
        const status = page.getByTestId('nat-table-live-region');
        const rows = page.getByTestId('nat-table-row');

        await test.step('THEN: each replacement describes its own result', async () => {
          await input.fill('Security');
          await expect(rows).toHaveCount(2);
          await expect(status).toHaveText('2 rows match "Security".');

          await input.fill('zzzzz');
          await expect(rows).toHaveCount(0);
          await expect(status).toHaveText('No rows match "zzzzz".');

          await input.fill('Alpha');
          await expect(rows).toHaveCount(1);
          await expect(status).toHaveText('1 row matches "Alpha".');
        });

        await test.step('THEN: clearing restores and announces all rows', async () => {
          await input.press('Escape');
          await expect(rows).toHaveCount(6);
          await expect(status).toHaveText('All 6 rows.');
        });
      });
    });

    test.describe('WHEN: the search example is scanned with axe-core', () => {
      test('THEN: it has no WCAG A/AA violations', async ({ page }) => {
        await expectNoAxeViolations(page, '[data-testid="docs-example-filtering-search-preview-panel"]');
      });
    });
  });
});
