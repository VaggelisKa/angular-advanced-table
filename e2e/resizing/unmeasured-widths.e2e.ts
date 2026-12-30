import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const GRIDS = ['mixed', 'all-capped', 'sized', 'virtual'];
const WIDTHS = [...Array.from({ length: 16 }, (_, index) => 320 + index * 83), 1043];

// Scrollbars that take up space, as on Windows.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

const readHeaderEdges = async (page: Page): Promise<number[][][]> =>
  Promise.all(
    GRIDS.map(async (grid) =>
      page
        .getByTestId(grid)
        .getByTestId(/^nat-table-header-/)
        .evaluateAll((headers) =>
          headers.map((header) => {
            const { left, right } = header.getBoundingClientRect();

            return [left, right];
          })
        )
    )
  );

test.describe('FEATURE: Column widths before the grid is measured', () => {
  test.describe('GIVEN: resizable grids with resized, capped and pinned columns', () => {
    test.describe('WHEN: nothing measures them, as in a page from the server', () => {
      test('THEN: every column already has the place it gets once the grid is measured', async ({ context, page }) => {
        const unmeasured = await context.newPage();

        // Without it, a grid never learns how wide it is.
        await unmeasured.addInitScript(() => {
          Reflect.deleteProperty(globalThis, 'ResizeObserver');
        });

        for (const target of [page, unmeasured]) {
          await target.goto('/?fixture=resizable-grid');
          await expect(target.getByTestId('nat-table-header-last').first()).toBeVisible();
        }

        await expect(page.getByTestId('nat-table-col').first()).toHaveAttribute('style', /^width: \d+px;$/);
        await expect(unmeasured.getByTestId('nat-table-col').first()).toHaveAttribute('style', /var\(--sys-nat-table-/);

        for (const width of WIDTHS) {
          for (const target of [page, unmeasured]) await target.setViewportSize({ width, height: 600 });

          const edges = await readHeaderEdges(unmeasured);

          expect(edges.map((headers) => headers.length)).toStrictEqual([7, 5, 4, 7]);
          await expect.poll(async () => readHeaderEdges(page), { message: `at a width of ${width}px` }).toStrictEqual(edges);
        }
      });
    });
  });
});
