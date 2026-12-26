import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The distance between two neighbouring pinned columns, in the header and in the first row. */
async function gaps(page: Page, left: string, right: string): Promise<number[]> {
  return Promise.all(
    ['header', 'cell'].map(async (part) => {
      const [before, after] = await Promise.all(
        [left, right].map(async (id) => page.getByTestId(`nat-table-${part}-${id}`).first().boundingBox())
      );

      return before && after ? Math.abs(Math.round(after.x - before.x - before.width)) : NaN;
    })
  );
}

test.describe('FEATURE: Pinned columns of a static table', () => {
  test.describe('GIVEN: two columns pinned to each side, with widths that the browser chooses', () => {
    test.describe('WHEN: the table scrolls sideways and its content changes', () => {
      test('THEN: the pinned columns stay next to each other', async ({ page }) => {
        await page.setViewportSize({ width: 600, height: 600 });
        await page.goto('/?fixture=pinned-columns');

        const region = page.getByTestId('nat-table-static-region');

        await test.step('THEN: there is no gap or overlap at the start', async () => {
          await expect(page.getByTestId('nat-table-row')).toHaveCount(5);
          await expect.poll(async () => gaps(page, 'field0', 'field1')).toStrictEqual([0, 0]);
          await expect.poll(async () => gaps(page, 'field6', 'field7')).toStrictEqual([0, 0]);
        });

        await test.step('THEN: nor at the end', async () => {
          await region.evaluate((element) => element.scrollTo({ left: element.scrollWidth }));
          await expect.poll(async () => region.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
          await expect.poll(async () => gaps(page, 'field0', 'field1')).toStrictEqual([0, 0]);
          await expect.poll(async () => gaps(page, 'field6', 'field7')).toStrictEqual([0, 0]);
        });

        await test.step('THEN: nor after longer values widen the columns', async () => {
          const header = page.getByTestId('nat-table-header-field0');
          const before = (await header.boundingBox())?.width ?? 0;

          await page.getByTestId('longer').click();
          await expect.poll(async () => (await header.boundingBox())?.width).toBeGreaterThan(before);
          await expect.poll(async () => gaps(page, 'field0', 'field1')).toStrictEqual([0, 0]);
          await expect.poll(async () => gaps(page, 'field6', 'field7')).toStrictEqual([0, 0]);
        });
      });
    });
  });
});
