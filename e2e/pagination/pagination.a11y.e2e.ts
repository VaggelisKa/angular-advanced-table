import { expect, test } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { loadDocsExamplePreview } from '../support/docs-example';
import { focusIndicatorOf, paintedContrast } from '../support/media';

test.describe('FEATURE: Pagination accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/docs/pagination');
    await loadDocsExamplePreview(page, 'pagination', 'Client and manual pagination');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(`GIVEN: a column menu in the ${scheme} theme`, () => {
      test.use({ colorScheme: scheme });

      test.describe('WHEN: the menu is idle and then receives keyboard focus', () => {
        test('THEN: it gives both the icon and the focus outline at least 3 to 1 contrast', async ({ page }) => {
          const menu = page.getByTestId('pagination-client').getByTestId('nat-table-header-actions-menu-name');

          await expect(menu).toBeVisible();
          expect(await paintedContrast(menu, 'color')).toBeGreaterThanOrEqual(3);
          await page.keyboard.press('Tab');
          await menu.focus();
          expect((await focusIndicatorOf(menu)).outlineWidthPx).toBeGreaterThanOrEqual(2);
          expect(await paintedContrast(menu, 'outlineColor')).toBeGreaterThanOrEqual(3);
        });
      });
    });
  }

  test.describe('GIVEN: the pagination example is loaded', () => {
    test.describe('WHEN: navigating columns with the slider at 320px', () => {
      test('THEN: it follows End and Home and exposes the position to assistive technology', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 760 });

        const demo = page.getByTestId('pagination-manual');
        const range = demo.getByTestId('nat-scroll-position');

        await expect(range).toBeEnabled();
        await range.press('End');
        await expect(range).toBeFocused();
        await expect(range).toHaveAttribute('aria-valuetext', 'Columns · 100%');
        await expect(demo.getByTestId('nat-scroll-right')).toBeDisabled();
        await range.press('Home');
        await expect(range).toHaveAttribute('aria-valuetext', 'Columns · 0%');
        await expect(demo.getByTestId('nat-table-region')).toHaveJSProperty('scrollLeft', 0);
        await expectNoAxeViolations(page, '[data-testid="docs-example-pagination-preview-panel"]');
      });
    });

    test.describe('WHEN: Tab traverses the pagination row', () => {
      // Pagination is deliberately not a toolbar: a roving tabindex would put
      // the select and both pager buttons behind a single Tab stop, leaving
      // Previous/Next unreachable for anyone who does not guess at arrow keys.
      test('THEN: it reaches the page-size select and both pager buttons as separate tab stops', async ({ page }) => {
        const clientCard = page.getByTestId('pagination-client');
        const rowsPerPageSelect = clientCard.getByRole('combobox');
        const nextBtn = clientCard.getByRole('button', { name: 'Next page' });
        const prevBtn = clientCard.getByRole('button', { name: 'Previous page' });

        await test.step('GIVEN: the pagination row exposes no toolbar role', async () => {
          await expect(clientCard.getByRole('toolbar')).toHaveCount(0);
        });

        await test.step('THEN: on the first page Previous is disabled, so Tab goes select → Next', async () => {
          await expect(prevBtn).toBeDisabled();

          await rowsPerPageSelect.focus();
          await page.keyboard.press('Tab');

          await expect(nextBtn).toBeFocused();
        });

        await test.step('THEN: on the last page Previous is enabled and Tab reaches it after the select', async () => {
          await page.keyboard.press('Enter');
          await expect(prevBtn).toBeEnabled();
          // Two pages of demo data: page 2 is the last, so Next is disabled
          // and drops out of the tab order.
          await expect(nextBtn).toBeDisabled();

          await rowsPerPageSelect.focus();
          await page.keyboard.press('Tab');
          await expect(prevBtn).toBeFocused();

          await page.keyboard.press('Tab');
          await expect(nextBtn).not.toBeFocused();
        });

        await test.step('THEN: Shift+Tab walks back through Previous to the select', async () => {
          await prevBtn.focus();
          await page.keyboard.press('Shift+Tab');
          await expect(rowsPerPageSelect).toBeFocused();
        });
      });
    });

    test.describe('WHEN: keyboard activates page-size select and navigation buttons', () => {
      test('THEN: it navigates client-side pagination using keyboard only', async ({ page }) => {
        const clientCard = page.getByTestId('pagination-client');
        const clientTable = clientCard.locator('table');
        const rowsPerPageSelect = clientCard.getByRole('combobox');
        const nextBtn = clientCard.getByRole('button', { name: 'Next page' });
        const prevBtn = clientCard.getByRole('button', { name: 'Previous page' });

        await test.step('THEN: the client-side grid starts with the default page size', async () => {
          // Initial page size is 3
          await expect(clientTable.locator('tbody tr')).toHaveCount(3);
        });

        await test.step('THEN: five rows are shown after selecting page size 5 via keyboard', async () => {
          await rowsPerPageSelect.focus();
          await rowsPerPageSelect.selectOption('5');

          await expect(clientTable.locator('tbody tr')).toHaveCount(5);
        });

        await test.step('THEN: three rows are shown after selecting page size 3 via keyboard', async () => {
          await rowsPerPageSelect.focus();
          await rowsPerPageSelect.selectOption('3');

          await expect(clientTable.locator('tbody tr')).toHaveCount(3);
        });

        await test.step('THEN: the first page disables Previous', async () => {
          await expect(prevBtn).toBeDisabled();
        });

        await test.step('THEN: Previous is enabled after focusing Next and pressing Enter', async () => {
          await nextBtn.focus();
          await page.keyboard.press('Enter');

          await expect(prevBtn).toBeEnabled();
        });
      });
    });

    test.describe('WHEN: the pagination example is scanned with axe-core', () => {
      test('THEN: it has no WCAG A/AA violations', async ({ page }) => {
        await expectNoAxeViolations(page, '[data-testid="docs-example-pagination-preview-panel"]');
      });
    });
  });
});
