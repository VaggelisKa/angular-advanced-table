import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { waitForHydration } from '../support/hydration';

test.use({ viewport: { width: 640, height: 900 } });

/** Scrolls the grid until its edge leaves only the first 24px of the sort button visible. */
const cutOffSortButton = async (region: Locator, button: Locator): Promise<{ x: number; y: number; scrollLeft: number }> => {
  await region.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));

  const buttonElement = await button.elementHandle();

  return region.evaluate((element, target) => {
    if (!target) throw new Error('The sort button is not rendered.');

    const edge = element.getBoundingClientRect().left + element.clientWidth;

    element.scrollLeft += target.getBoundingClientRect().left + 24 - edge;

    const { left, right, top, height } = target.getBoundingClientRect();

    if (right <= edge) throw new Error('The grid edge does not cut off the sort button.');

    return { x: left + 12, y: top + height / 2, scrollLeft: element.scrollLeft };
  }, buttonElement);
};

const pressAndRelease = async (page: Page, { x, y }: { x: number; y: number }): Promise<void> => {
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
  });
  await page.mouse.up();
};

test.describe('FEATURE: Sorting a column that the grid edge cuts off', () => {
  test.describe('GIVEN: only the start of a sort button is visible', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/examples/builder');
      await waitForHydration(page);
    });

    for (const focusTarget of ['button', 'header cell'] as const) {
      test.describe(`WHEN: it is clicked and the browser focuses the ${focusTarget}`, () => {
        test('THEN: the first click sorts and the grid does not scroll', async ({ page }) => {
          const region = page.getByTestId('nat-table-region');
          const header = page.getByTestId('nat-table-header-value');
          const button = page.getByTestId('nat-table-header-sort-value');

          if (focusTarget === 'header cell') {
            // Safari does not focus a clicked button. It focuses the closest focusable ancestor.
            await button.evaluate((element) => {
              element.addEventListener('mousedown', (event) => {
                event.preventDefault();
                element.closest('th')?.focus({ preventScroll: true });
              });
            });
          }

          const point = await cutOffSortButton(region, button);

          await pressAndRelease(page, point);

          // A number column sorts descending first.
          await expect(header).toHaveAttribute('aria-sort', 'descending');
          expect(await region.evaluate((element) => element.scrollLeft)).toBe(point.scrollLeft);
        });
      });
    }

    test.describe('WHEN: the header is reached with the keyboard', () => {
      test('THEN: the grid still scrolls the whole column into view', async ({ page }) => {
        const region = page.getByTestId('nat-table-region');
        const header = page.getByTestId('nat-table-header-value');

        await cutOffSortButton(region, page.getByTestId('nat-table-header-sort-value'));
        await page.getByTestId('nat-table-header-owner').focus();
        await page.keyboard.press('ArrowRight');

        await expect(header).toBeFocused();

        const regionBox = await region.boundingBox();
        const headerBox = await header.boundingBox();

        if (!regionBox || !headerBox) throw new Error('The grid is not laid out.');

        // Column widths are fractional and the browser can round the scroll position, so allow 1px.
        expect(headerBox.x).toBeGreaterThanOrEqual(regionBox.x - 1);
        expect(headerBox.x + headerBox.width).toBeLessThanOrEqual(regionBox.x + regionBox.width + 1);
      });
    });
  });
});
