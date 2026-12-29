import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { expectNoAxeViolations } from '../support/axe';
import { loadDocsExamplePreview } from '../support/docs-example';

const COLUMN_COUNT = 53;

const scrollSideways = async (region: Locator, left: number): Promise<void> => {
  await region.evaluate((element, target) => {
    element.scrollLeft = target;
  }, left);
};

/** Looks at a line of points through the middle of the grid. */
const hasEmptySpot = async (region: Locator): Promise<boolean> =>
  region.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    const points = Array.from({ length: Math.floor(width / 40) }, (_, index) => left + 20 + index * 40);

    return points.some((x) =>
      Boolean(document.elementFromPoint(x, top + height / 2)?.closest('[data-testid="nat-table-column-gap"]'))
    );
  });

const openGrid = async (page: Page): Promise<{ grid: Locator; region: Locator; row: Locator }> => {
  await page.goto('/docs/virtualization');
  await loadDocsExamplePreview(page, 'virtualization-wide', 'Ten thousand rows with 53 columns');

  const grid = page.getByTestId('virtualization-wide-table');

  return { grid, region: grid.getByTestId('nat-table-region'), row: grid.getByTestId('nat-table-row').first() };
};

test.describe('FEATURE: Virtual grid with more columns than fit in the view', () => {
  test.describe('GIVEN: ten thousand rows with 53 columns', () => {
    test.describe('WHEN: the reader scrolls sideways', () => {
      test('THEN: rows hold only the columns near the view, and the reader sees no empty spot', async ({ page }) => {
        const { grid, region, row } = await openGrid(page);
        const cells = row.getByRole('gridcell');

        await expect(grid.getByRole('grid')).toHaveAttribute('aria-colcount', String(COLUMN_COUNT));
        await expect(grid.getByRole('columnheader')).toHaveCount(COLUMN_COUNT);
        await expect(row.getByTestId('nat-table-cell-week-1')).toBeVisible();
        await expect(row.getByTestId('nat-table-cell-week-40')).toHaveCount(0);
        expect(await cells.count()).toBeLessThan(COLUMN_COUNT / 2);

        for (const left of [150, 900, 2600, 5000, 1200, 0]) {
          await scrollSideways(region, left);
          await expect.poll(async () => hasEmptySpot(region), `at ${left}`).toBe(false);
          await expect(row.getByTestId('nat-table-cell-name')).toBeInViewport();
          expect(await cells.count()).toBeLessThan(COLUMN_COUNT / 2);
        }
      });

      test('THEN: headers and cells of a column stay below each other', async ({ page }) => {
        const { grid, region, row } = await openGrid(page);

        await scrollSideways(region, 2600);

        const cell = row.getByTestId('nat-table-cell-week-26');
        const header = grid.getByTestId('nat-table-header-week-26');

        await expect(cell).toBeInViewport();
        await expect(cell).toHaveAttribute('aria-colindex', '27');
        expect((await cell.boundingBox())?.x).toBeCloseTo((await header.boundingBox())?.x ?? 0, 0);
        expect((await cell.boundingBox())?.width).toBeCloseTo((await header.boundingBox())?.width ?? 0, 0);
      });
    });

    test.describe('WHEN: the page is turned around and the grid is not', () => {
      test('THEN: the reader sees no empty spot', async ({ page }) => {
        const { region, row } = await openGrid(page);

        for (const [direction, week] of [
          ['rtl', 50],
          ['ltr', 2]
        ] as const) {
          await page.evaluate((next) => {
            document.documentElement.dir = next;
          }, direction);
          await expect(row.getByTestId(`nat-table-cell-week-${week}`)).toBeInViewport();
          await expect.poll(async () => hasEmptySpot(region)).toBe(false);
        }
      });
    });

    test.describe('WHEN: the reader uses the keyboard', () => {
      test('THEN: End, Home and the arrow keys reach every column', async ({ page }) => {
        const { region, row } = await openGrid(page);

        await row.getByTestId('nat-table-cell-week-2').click();
        await page.keyboard.press('End');
        await expect(row.getByTestId('nat-table-cell-week-52')).toBeFocused();
        await expect(row.getByTestId('nat-table-cell-week-52')).toBeInViewport({ ratio: 1 });

        await page.keyboard.press('Home');
        await expect(row.getByTestId('nat-table-cell-name')).toBeFocused();

        for (let count = 0; count < 25; count++) await page.keyboard.press('ArrowRight');

        await expect(row.getByTestId('nat-table-cell-week-25')).toBeFocused();
        await expect(row.getByTestId('nat-table-cell-week-25')).toBeInViewport({ ratio: 1 });
        expect(await hasEmptySpot(region)).toBe(false);
      });

      test('THEN: focus stays on its cell while they scroll away, and goes on from there', async ({ page }) => {
        const { region, row } = await openGrid(page);

        await row.getByTestId('nat-table-cell-week-3').click();
        await scrollSideways(region, 5000);
        await expect(row.getByTestId('nat-table-cell-week-50')).toBeInViewport();
        await expect(row.getByTestId('nat-table-cell-week-3')).toBeFocused();

        await page.keyboard.press('ArrowRight');
        await expect(row.getByTestId('nat-table-cell-week-4')).toBeFocused();
        await expect(row.getByTestId('nat-table-cell-week-4')).toBeInViewport({ ratio: 1 });
      });
    });

    test.describe('WHEN: columns in the middle are drawn', () => {
      test('THEN: the grid has no WCAG A/AA violations', async ({ page }) => {
        const { region, row } = await openGrid(page);

        await scrollSideways(region, 2600);
        await expect(row.getByTestId('nat-table-cell-week-26')).toBeInViewport();

        await expectNoAxeViolations(page, '[data-testid="docs-example-virtualization-wide-preview-panel"]');
      });
    });
  });
});
