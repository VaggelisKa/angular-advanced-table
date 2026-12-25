import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { loadDocsExamplePreview } from '../support/docs-example';

test.describe('FEATURE: Column reordering accessibility', () => {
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

        // Initially order is: Name, Category, Status, Value
        await expect.poll(async () => visibleColumnIds(page)).toEqual(['name', 'category', 'status', 'value']);

        const nameHeader = page.getByRole('grid', { name: 'Reordering demo table' }).getByRole('button', { name: 'Sort by Name' });

        await nameHeader.focus();
        await expect(nameHeader).toBeFocused();

        await page.keyboard.press('ControlOrMeta+Shift+ArrowRight');

        await test.step('THEN: Name swaps with Category', async () => {
          // Order should now be: Category, Name, Status, Value
          await expect.poll(async () => visibleColumnIds(page)).toEqual(['category', 'name', 'status', 'value']);
        });
      });
    });

    test.describe('WHEN: a column header is moved left twice with Mod+Shift+ArrowLeft', () => {
      test('THEN: focus follows the header, so the shortcut works again', async ({ page }) => {
        const statusHeader = page.getByRole('grid', { name: 'Reordering demo table' }).getByRole('button', { name: 'Sort by Status' });

        await statusHeader.focus();

        // Moving left detaches the focused header. Moving right moves its neighbor instead.
        for (const order of [
          ['name', 'status', 'category', 'value'],
          ['status', 'name', 'category', 'value']
        ]) {
          await page.keyboard.press('ControlOrMeta+Shift+ArrowLeft');
          await expect.poll(async () => visibleColumnIds(page)).toEqual(order);
          await expect(statusHeader).toBeFocused();
        }
      });
    });

    test.describe('WHEN: the column reordering example is scanned with axe-core', () => {
      test('THEN: it has no WCAG A/AA violations', async ({ page }) => {
        await expectNoAxeViolations(page, '[data-testid="docs-example-column-reordering-preview-panel"]');
      });
    });
  });
});
