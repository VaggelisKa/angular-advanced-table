import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { expect, test } from '@playwright/test';

import { loadDocsExamplePreview } from '../support/docs-example';

test.describe('FEATURE: Pagination', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/docs/pagination');
    await loadDocsExamplePreview(page, 'pagination', 'Client and manual pagination');
  });

  test.describe('GIVEN: the pagination example is loaded', () => {
    test.describe('WHEN: a developer opens the source tabs', () => {
      test('THEN: it shows the running template, component and shared rows', async ({ page }) => {
        await page.getByTestId('docs-example-pagination-code-tab').click();

        const source = resolve(dirname(test.info().file), '../../apps/showcase/src/app/docs/demos/pagination');

        for (const [id, file] of [
          ['html', 'pagination.html'],
          ['ts', 'pagination.ts'],
          ['data', '../demo-data.ts']
        ]) {
          await page.getByTestId(`docs-example-pagination-${id}-tab`).click();

          const panel = page.getByTestId(`docs-example-pagination-${id}-panel`);
          const expected = await readFile(resolve(source, file), 'utf8');

          await expect(panel).toBeVisible();
          await expect(panel).toContainText(expected.trim());
        }
      });
    });

    test.describe('WHEN: the page-size select and Next page are clicked (client-side)', () => {
      test('THEN: it supports client-side pagination and page size configuration', async ({ page }) => {
        const clientCard = page.getByTestId('pagination-client');
        const clientTable = clientCard.locator('table');
        // Pagination is a plain control row, not a toolbar — its controls are ordinary tab stops.
        const pager = clientCard.getByRole('group', { name: 'Table pagination' });
        const rowsPerPageSelect = clientCard.getByRole('combobox');
        const nextBtn = pager.getByRole('button', { name: 'Next page' });
        const prevBtn = pager.getByRole('button', { name: 'Previous page' });

        await test.step('THEN: the page renders', async () => {
          await expect(page.getByRole('heading', { name: 'Client and manual pagination' })).toBeVisible();
        });

        await test.step('THEN: the client-side grid starts with the default page size', async () => {
          // Initial page size is 3
          await expect(clientTable.locator('tbody tr')).toHaveCount(3);
        });

        await test.step('THEN: five rows are shown after the page size changes to 5', async () => {
          await rowsPerPageSelect.selectOption('5');

          await expect(clientTable.locator('tbody tr')).toHaveCount(5);
        });

        await test.step('THEN: three rows are shown after the page size changes back to 3', async () => {
          await rowsPerPageSelect.selectOption('3');

          await expect(clientTable.locator('tbody tr')).toHaveCount(3);
        });

        await test.step('THEN: the first page disables Previous', async () => {
          await expect(prevBtn).toBeDisabled();
        });

        await test.step('THEN: Previous is enabled and still shows three rows after clicking Next', async () => {
          await nextBtn.click();

          await expect(prevBtn).toBeEnabled();
          await expect(clientTable.locator('tbody tr')).toHaveCount(3);
        });
      });
    });

    test.describe('WHEN: the pager is driven with the keyboard to each boundary', () => {
      test('THEN: it moves focus to the other page button when the focused one disables', async ({ page }) => {
        const clientCard = page.getByTestId('pagination-client');
        const nextBtn = clientCard.getByTestId('nat-table-pagination-next');
        const prevBtn = clientCard.getByTestId('nat-table-pagination-previous');
        const firstCell = clientCard.locator('tbody tr').first().locator('td').first();
        // Presses Enter on the focused page button and waits for the next page to render.
        const turnPage = async (): Promise<void> => {
          const before = await firstCell.textContent();

          await page.keyboard.press('Enter');
          await expect(firstCell).not.toHaveText(before ?? '');
        };

        await test.step('THEN: focus moves to Previous when Next disables on the last page', async () => {
          await nextBtn.focus();

          while (await nextBtn.isEnabled()) {
            await expect(nextBtn).toBeFocused();
            await turnPage();
          }

          await expect(prevBtn).toBeFocused();
        });

        await test.step('THEN: focus moves to Next when Previous disables on the first page', async () => {
          while (await prevBtn.isEnabled()) {
            await expect(prevBtn).toBeFocused();
            await turnPage();
          }

          await expect(nextBtn).toBeFocused();
        });
      });
    });

    test.describe('WHEN: the Next page button is clicked (manual data handling)', () => {
      test('THEN: it supports manual pagination', async ({ page }) => {
        const manualCard = page.getByTestId('pagination-manual');
        const manualTable = manualCard.locator('table');
        const pager = manualCard.getByRole('group', { name: 'Table pagination' });
        const nextBtn = pager.getByRole('button', { name: 'Next page' });

        await test.step('THEN: page 1 shows the first three names', async () => {
          // Page 1 names come from mock dataset index 0-2
          await expect(manualTable.locator('tbody tr')).toHaveCount(3);
          const nameCells = manualTable.locator('tbody [data-column-id="name"]');

          await expect(nameCells).toContainText(['Alpha Searcher', 'Beta Runner', 'Gamma Processor']);
        });

        await test.step('THEN: page 2 shows the next three names after clicking Next', async () => {
          await nextBtn.click();

          // Page 2 names come from mock dataset index 3-5
          await expect(manualTable.locator('tbody tr')).toHaveCount(3);
          const nameCells = manualTable.locator('tbody [data-column-id="name"]');

          await expect(nameCells).toContainText(['Delta Watcher', 'Epsilon Shield', 'Zeta Pipeline']);
        });
      });
    });
  });
});
