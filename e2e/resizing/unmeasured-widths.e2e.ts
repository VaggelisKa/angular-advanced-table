import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const readHeaderEdges = async (page: Page): Promise<number[][]> =>
  page.getByTestId(/^nat-table-header-/).evaluateAll((headers) =>
    headers.map((header) => {
      const { left, right } = header.getBoundingClientRect();

      return [left, right];
    })
  );

test.describe('FEATURE: Column widths before the grid is measured', () => {
  test.describe('GIVEN: a resizable grid with resized, capped and pinned columns', () => {
    test.describe('WHEN: nothing measures it, as in a page from the server', () => {
      test('THEN: every column already has the place it gets once it is measured', async ({ context, page }) => {
        const unmeasured = await context.newPage();

        // Without it, the grid never learns how wide it is.
        await unmeasured.addInitScript(() => {
          Reflect.deleteProperty(globalThis, 'ResizeObserver');
        });

        for (const width of [320, 700, 1001, 1283, 1600]) {
          for (const target of [page, unmeasured]) {
            await target.setViewportSize({ width, height: 600 });
            await target.goto('/?fixture=resizable-grid');
            await expect(target.getByTestId('nat-table-header-last')).toBeVisible();
          }

          await expect(page.getByTestId('nat-table-col').first()).toHaveAttribute('style', /^width: \d+px;$/);
          await expect(unmeasured.getByTestId('nat-table-col').first()).toHaveAttribute('style', /var\(--sys-nat-width-/);

          expect(await readHeaderEdges(unmeasured)).toStrictEqual(await readHeaderEdges(page));
        }
      });
    });
  });
});
