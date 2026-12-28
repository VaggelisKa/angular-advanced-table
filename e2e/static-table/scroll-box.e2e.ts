import { expect, test } from '@playwright/test';

test.describe('FEATURE: The scroll box around a table', () => {
  for (const { renderer, regionId, bodyId } of [
    { renderer: 'NatTable', regionId: 'nat-table-static-region', bodyId: 'nat-table-static-body' },
    { renderer: 'NatGrid', regionId: 'nat-table-region', bodyId: 'nat-table-body' }
  ]) {
    test.describe(`GIVEN: a ${renderer} with rows and a fixed height`, () => {
      test.beforeEach(async ({ page }) => {
        await page.goto(`/?fixture=scroll-box&renderer=${renderer}`);
        await expect(page.getByTestId('nat-table-row')).toHaveCount(100);
      });

      test.describe('WHEN: the rows make way for a message', () => {
        test('THEN: the box becomes a flex box only then, and the message fills it', async ({ page }) => {
          const region = page.getByTestId(regionId);

          await expect(region).toHaveCSS('display', 'block');
          await page.getByTestId('clear-rows').click();
          await expect(page.getByTestId('nat-table-row')).toHaveCount(0);
          await expect(region).toHaveCSS('display', 'flex');

          const end = await region.evaluate(
            (element) => element.getBoundingClientRect().top + element.clientTop + element.clientHeight
          );
          const messageEnd = await page.getByTestId(bodyId).evaluate((element) => element.getBoundingClientRect().bottom);

          expect(messageEnd).toBeCloseTo(end, 0);
        });
      });
    });
  }

  test.describe('GIVEN: a NatGrid that draws only the rows in view', () => {
    test.describe('WHEN: the rows make way for a message', () => {
      test('THEN: the box is a flex box before and after, because WebKit loses the scroll position when it changes', async ({
        page
      }) => {
        const region = page.getByTestId('nat-table-region');

        await page.goto('/?fixture=scroll-box&renderer=WindowedGrid');
        await expect(page.getByTestId('nat-table-row').first()).toBeVisible();
        await expect(region).toHaveCSS('display', 'flex');
        await page.getByTestId('clear-rows').click();
        await expect(page.getByTestId('nat-table-row')).toHaveCount(0);
        await expect(region).toHaveCSS('display', 'flex');
      });
    });
  });

  test.describe('GIVEN: a NatTable with `natTableFirstRows`', () => {
    test.describe('WHEN: only the first rows are drawn', () => {
      test('THEN: they start below the header and the box can scroll as far as with every row', async ({ page }) => {
        const region = page.getByTestId('nat-table-static-region');
        const rows = page.getByTestId('nat-table-row');
        const scrollHeight = async (): Promise<number> => region.evaluate((element) => element.scrollHeight);

        await page.addInitScript(() => {
          const request = globalThis.requestAnimationFrame.bind(globalThis);
          const held: FrameRequestCallback[] = [];

          globalThis.requestAnimationFrame = (callback): number => held.push(callback);
          document.addEventListener('release-frames', () => {
            globalThis.requestAnimationFrame = request;
            held.forEach((callback) => request(callback));
          });
        });
        await page.goto('/?fixture=scroll-box&renderer=NatTable');

        await expect(rows).toHaveCount(30);
        await expect(page.getByTestId('nat-table-undrawn-rows')).toBeAttached();
        await expect(region).toHaveCSS('display', 'block');

        const gap = await page
          .getByTestId('nat-table-static')
          .evaluate<number, HTMLTableElement>(({ tBodies, tHead }) => tBodies[0].offsetTop - (tHead?.offsetHeight ?? 0));
        const estimate = await scrollHeight();

        expect(gap).toBe(0);
        await page.evaluate(() => document.dispatchEvent(new Event('release-frames')));
        await expect(rows).toHaveCount(100);
        expect(Math.abs((await scrollHeight()) - estimate)).toBeLessThanOrEqual(2);
      });
    });
  });
});
