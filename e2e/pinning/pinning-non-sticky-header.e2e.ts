import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 500, height: 900 } });

test.describe('FEATURE: Pinned columns without a sticky header', () => {
  test.describe('GIVEN: a grid with a pinned column and stickyHeader off', () => {
    test.describe('WHEN: it is scrolled sideways', () => {
      test('THEN: the body cells stay in place with their header', async ({ page }) => {
        await page.goto('/examples/builder');

        const grid = page.getByRole('grid', { name: 'Custom configured table preview' });
        const region = page.getByTestId('nat-table-region');
        const header = grid.getByTestId('nat-table-header-name');
        const cell = grid.getByRole('rowheader').first();

        await expect(grid).not.toHaveClass(/has-sticky-header/);
        await expect(cell).toHaveAttribute('data-column-id', 'name');

        const before = await cell.boundingBox();

        await region.evaluate((element) => {
          element.scrollLeft = 120;
        });
        await expect.poll(async () => region.evaluate((element) => element.scrollLeft)).toBe(120);

        const after = await cell.boundingBox();

        expect(after?.x).toBe(before?.x);
        expect((await header.boundingBox())?.x).toBe(after?.x);
      });
    });
  });
});
