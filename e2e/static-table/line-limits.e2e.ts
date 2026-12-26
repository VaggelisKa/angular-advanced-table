import { expect, test } from '@playwright/test';

test.describe('FEATURE: Native table without line limits', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?fixture=static-table');
    await expect(page.getByTestId('nat-table-row')).toHaveCount(50);
  });

  test.describe('GIVEN: a column with words wider than the column', () => {
    test.describe('WHEN: every column turns its line limit off', () => {
      test('THEN: rows grow with the bare text and no text leaves its cell', async ({ page }) => {
        const cell = page.getByTestId('nat-table-cell-field1').first();
        const short = page.getByTestId('nat-table-cell-field2').first();
        const before = await short.boundingBox();

        await page.getByTestId('unlimited').click();
        await expect(cell).toContainText('Donaudampfschifffahrtsgesellschaft');

        const { children, lines, overflow } = await cell.evaluate((el) => {
          const range = document.createRange();

          range.selectNodeContents(el);

          const text = [...range.getClientRects()];
          const box = el.getBoundingClientRect();

          return {
            children: el.childElementCount,
            lines: new Set(text.map(({ top }) => Math.round(top))).size,
            overflow: Math.max(
              ...text.map(({ left, right, bottom }) => Math.max(box.left - left, right - box.right, bottom - box.bottom))
            )
          };
        });

        expect(children).toBe(0);
        expect(lines).toBeGreaterThan(2);
        expect(overflow).toBeLessThanOrEqual(0.5);

        const after = await short.boundingBox();

        expect(after?.x).toBe(before?.x);
        expect(after?.width).toBe(before?.width);
      });
    });
  });
});
