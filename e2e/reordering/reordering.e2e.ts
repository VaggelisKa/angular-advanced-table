import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { loadDocsExamplePreview } from '../support/docs-example';
import { applyDocumentDirection } from '../support/document-direction';

test.describe('FEATURE: Column reordering', () => {
  const visibleColumnIds = async (page: Page): Promise<string[]> =>
    page
      .getByTestId('reordering-order-item')
      .evaluateAll((items) => items.map((item) => item.getAttribute('data-column-id')).filter((id): id is string => id !== null));

  test.describe('GIVEN: the reordering example is loaded', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/docs/column-layout');
      await loadDocsExamplePreview(page, 'column-reordering', 'Column reordering');
    });

    test.describe('WHEN: a column header is focused and Mod+Shift+ArrowRight is pressed', () => {
      test('THEN: it swaps the column with its right neighbor', async ({ page }) => {
        await expect(page.getByRole('heading', { name: 'Column reordering' })).toBeVisible();

        await expect.poll(async () => visibleColumnIds(page)).toEqual(['name', 'category', 'status', 'value']);

        const nameHeader = page.getByRole('grid', { name: 'Reordering demo table' }).getByRole('button', { name: 'Sort by Name' });

        await nameHeader.focus();

        await page.keyboard.press('ControlOrMeta+Shift+ArrowRight');

        await test.step('THEN: Name swaps with Category', async () => {
          await expect.poll(async () => visibleColumnIds(page)).toEqual(['category', 'name', 'status', 'value']);
        });
      });
    });
  });

  test.describe('GIVEN: a right-to-left page', () => {
    test.beforeEach(async ({ page }) => {
      await applyDocumentDirection(page, 'rtl');
      await page.goto('/examples/builder');
    });

    test.describe('WHEN: a column is moved or pinned to the left', () => {
      test('THEN: it goes to the left of the screen', async ({ page }) => {
        const grid = page.getByRole('grid', { name: 'Custom configured table preview' });
        const columnsFromLeft = async (): Promise<string[]> =>
          grid.locator('thead th[data-column-id]').evaluateAll((cells) =>
            cells
              .map((cell) => ({ id: cell.getAttribute('data-column-id') ?? '', x: cell.getBoundingClientRect().x }))
              .sort((a, b) => a.x - b.x)
              .map(({ id }) => id)
          );

        await expect.poll(columnsFromLeft).toEqual(['value', 'owner', 'status', 'category', 'name']);

        await test.step('THEN: Mod+Shift+ArrowLeft moves it one place to the left', async () => {
          await grid.getByTestId('nat-table-header-category').press('ControlOrMeta+Shift+ArrowLeft');

          await expect.poll(columnsFromLeft).toEqual(['value', 'owner', 'category', 'status', 'name']);
        });

        await test.step('THEN: Move left moves it one place to the left', async () => {
          await grid.getByTestId('nat-table-header-actions-menu-category').click();
          await page.getByTestId('nat-table-header-move-left-category').click();

          await expect.poll(columnsFromLeft).toEqual(['value', 'category', 'owner', 'status', 'name']);
        });

        await test.step('THEN: Pin left pins it to the left edge', async () => {
          await grid.getByTestId('nat-table-header-actions-menu-category').click();
          await page.getByTestId('nat-table-header-pin-left-category').click();

          await expect.poll(columnsFromLeft).toEqual(['category', 'value', 'owner', 'status', 'name']);
        });
      });
    });
  });
});
