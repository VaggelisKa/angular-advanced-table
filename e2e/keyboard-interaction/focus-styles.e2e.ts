import type { Locator } from '@playwright/test';
import { expect, test } from '@playwright/test';

const REGION_BORDER = 'rgba(128, 128, 128, 0.24)';

const expectFocusBorder = async (region: Locator, visible: boolean): Promise<void> => {
  if (visible) await expect(region).not.toHaveCSS('border-top-color', REGION_BORDER);
  else await expect(region).toHaveCSS('border-top-color', REGION_BORDER);
};

test.describe('FEATURE: Styles that follow the focus', () => {
  test.describe('GIVEN: a NatGrid with all of its rows drawn', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto('/?fixture=scroll-box&renderer=NatGrid');
      await expect(page.getByTestId('nat-table-row')).toHaveCount(100);
    });

    test.describe('WHEN: the reader clicks a cell and goes on with the arrow keys', () => {
      test('THEN: the border shows the focus from the first key on', async ({ page }) => {
        const region = page.getByTestId('nat-table-region');
        const cells = page.getByTestId('nat-table-cell-id');

        await cells.first().click();
        await expect(cells.first()).toBeFocused();
        await expectFocusBorder(region, false);

        await page.keyboard.press('ArrowDown');
        await expect(cells.nth(1)).toBeFocused();
        await expectFocusBorder(region, true);

        await cells.nth(2).click();
        await expectFocusBorder(region, false);
      });
    });

    test.describe('WHEN: the reader goes from cell to cell', () => {
      test('THEN: the browser does not lay out the table again', async ({ page }) => {
        const cells = page.getByTestId('nat-table-cell-id');
        const session = await page.context().newCDPSession(page);
        const layouts = async (): Promise<number> => {
          await page.evaluate(async () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve))));

          const { metrics } = await session.send('Performance.getMetrics');

          return metrics.find(({ name }) => name === 'LayoutCount')?.value ?? Number.NaN;
        };

        await session.send('Performance.enable');
        await cells.first().click();
        await page.keyboard.press('ArrowDown');

        const before = await layouts();
        const rows = [2, 3, 4, 5];

        for (const row of rows) {
          await page.keyboard.press('ArrowDown');
          await expect(cells.nth(row)).toBeFocused();
          await layouts();
        }

        // Leaves room for a layout that has nothing to do with the keys.
        expect((await layouts()) - before).toBeLessThan(rows.length);

        await page.getByTestId('clear-rows').click();
        await expect(page.getByTestId('nat-table-row')).toHaveCount(0);
        expect(await layouts()).toBeGreaterThan(before);
      });
    });
  });

  test.describe('GIVEN: a NatTable that scrolls', () => {
    test.describe('WHEN: its scroll box has keyboard focus itself', () => {
      test('THEN: the box shows its own ring and keeps its border', async ({ page }) => {
        const region = page.getByTestId('nat-table-static-region');

        await page.goto('/?fixture=scroll-box&renderer=NatTable');
        await expect(region).toHaveAttribute('tabindex', '0');
        await page.getByTestId('clear-rows').focus();
        await page.keyboard.press('Tab');

        await expect(region).toBeFocused();
        await expect(region).toHaveCSS('outline-style', 'solid');
        await expectFocusBorder(region, false);
      });
    });
  });

  for (const renderer of ['NatTable', 'NatGrid']) {
    test.describe(`GIVEN: keyboard focus on a control in a ${renderer} cell`, () => {
      for (const { what, act } of [
        { what: 'is disabled', act: (button: HTMLButtonElement): void => void (button.disabled = true) },
        { what: 'leaves the page', act: (button: HTMLButtonElement): void => button.remove() }
      ]) {
        test.describe(`WHEN: the control ${what}`, () => {
          test('THEN: the border no longer shows the focus', async ({ page }) => {
            const region = page.getByTestId(/^nat-table-(static-)?region$/);

            await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=shadow`);

            const button = page.getByTestId('clear').first();

            await page.getByTestId('move').focus();
            await button.focus();
            await expectFocusBorder(region, true);
            await button.evaluate(act);

            await expectFocusBorder(region, false);
          });
        });
      }

      test.describe('WHEN: the control leaves the page and the scroll box gets the focus', () => {
        test('THEN: the border does not show it', async ({ page }) => {
          const region = page.getByTestId(/^nat-table-(static-)?region$/);

          await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=shadow`);
          await page.getByTestId('move').focus();
          await page.getByTestId('clear').first().focus();
          await expectFocusBorder(region, true);
          await page
            .getByTestId('field')
            .first()
            .evaluate((element) => {
              // Safari sends no event when a focused element leaves the page.
              for (const type of ['blur', 'focusout']) addEventListener(type, (event) => event.stopImmediatePropagation(), true);

              element.remove();
            });
          await region.evaluate((element) => {
            element.tabIndex = 0;
            element.focus();
          });

          await expect(region).toBeFocused();
          await expectFocusBorder(region, false);
        });
      });
    });
  }

  test.describe('GIVEN: a NatGrid with a chart in a cell that can have focus itself', () => {
    test.describe('WHEN: the reader goes to another cell with an arrow key and clicks the chart', () => {
      test('THEN: the border no longer shows the focus', async ({ page }) => {
        const region = page.getByTestId('nat-table-region');

        await page.goto('/?fixture=shadow-focus&renderer=NatGrid&kind=shadow');
        await page
          .getByTestId('field')
          .first()
          .evaluate((element) =>
            element.insertAdjacentHTML('afterend', '<svg data-testid="chart" height="20" tabindex="0" width="20"></svg>')
          );
        await page.getByTestId('nat-table-cell-name').first().click();
        await page.keyboard.press('ArrowDown');
        await expectFocusBorder(region, true);
        await page.getByTestId('chart').click();

        await expect(page.getByTestId('chart')).toBeFocused();
        await expectFocusBorder(region, false);
      });
    });
  });

  test.describe('GIVEN: a mark with an absolute position in a NatGrid cell', () => {
    test.describe('WHEN: the reader goes to its cell with an arrow key', () => {
      test('THEN: the mark covers that cell', async ({ page }) => {
        const cell = page.getByTestId('nat-table-cell-field').first();
        const mark = cell.getByTestId('mark');

        await page.goto('/?fixture=shadow-focus&renderer=NatGrid&kind=shadow');
        await cell
          .getByTestId('field')
          .evaluate((element) =>
            element.insertAdjacentHTML(
              'afterend',
              '<span data-testid="mark" style="position: absolute; inset: 0; pointer-events: none"></span>'
            )
          );
        await page.getByTestId('nat-table-cell-name').first().click();
        await page.keyboard.press('ArrowRight');
        await expect(cell).toBeFocused();

        const size = await cell.evaluate(({ clientHeight, clientWidth }) => [clientWidth, clientHeight]);

        expect(await mark.evaluate(({ clientHeight, clientWidth }) => [clientWidth, clientHeight])).toEqual(size);
      });
    });
  });

  test.describe('GIVEN: a NatGrid in each cell of another one, the second without rows', () => {
    test.describe('WHEN: a cell of the first inner grid has keyboard focus', () => {
      test('THEN: both boxes show it, and texts next to it stay cut off', async ({ page }) => {
        await page.goto('/?fixture=nested-grid');

        const inner = page.getByTestId('lines-0');
        const products = inner.getByTestId('nat-table-cell-product');

        await products.first().click();
        await page.keyboard.press('ArrowDown');
        await expect(products.last()).toBeFocused();

        await expectFocusBorder(inner.getByTestId('nat-table-region'), true);
        await expectFocusBorder(page.getByTestId('orders').getByTestId('nat-table-region').first(), true);
        await expectFocusBorder(page.getByTestId('lines-1').getByTestId('nat-table-region'), false);

        for (const product of await inner.getByTestId('product').all()) {
          await expect(product.locator('..')).toHaveCSS('overflow', 'hidden');
        }
      });
    });

    test.describe('WHEN: the second inner grid shows its message', () => {
      test('THEN: only its own box becomes a flex box', async ({ page }) => {
        await page.goto('/?fixture=nested-grid');

        await expect(page.getByTestId('lines-1').getByTestId('nat-table-region')).toHaveCSS('display', 'flex');
        await expect(page.getByTestId('orders').getByTestId('nat-table-region').first()).toHaveCSS('display', 'block');
      });
    });
  });
});
