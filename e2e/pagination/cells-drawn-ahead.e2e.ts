import { expect, test } from '@playwright/test';

import { areAmong, cellsDrawnAhead, recordCreatedCells } from '../support/cells-drawn-ahead';
import { loadDocsExamplePreview } from '../support/docs-example';

/** The unit tests run without layout, styles and animations. */
test.describe('FEATURE: The cells of the next page, drawn while the browser was idle', () => {
  for (const { name, content } of [
    { name: 'a CSS animation', content: '@keyframes enter { from { opacity: 0 } } td { animation: enter 60s; }' },
    { name: '`@starting-style`', content: 'td { opacity: 1; transition: opacity 60s !important; @starting-style { opacity: 0; } }' }
  ]) {
    test.describe(`GIVEN: cells that come in with ${name}`, () => {
      test('WHEN: the next page comes, THEN: every cell plays it', async ({ page }) => {
        const example = page.getByTestId('pagination-client');
        const rows = example.getByTestId('nat-table-row');
        const cells = rows.locator('td');

        await recordCreatedCells(page);
        await page.goto('/docs/pagination');
        await loadDocsExamplePreview(page, 'pagination', 'Client and manual pagination');
        await expect(rows).toHaveCount(3);
        await page.addStyleTag({ content });

        const first = await rows.first().getAttribute('data-row-id');
        const ready = await cellsDrawnAhead(page);

        await example.getByTestId('nat-table-pagination-next').click();
        await expect(rows.first()).not.toHaveAttribute('data-row-id', first ?? '');

        expect(new Set(await areAmong(cells, ready))).toStrictEqual(new Set([true]));
        expect(
          new Set(await cells.evaluateAll((elements) => elements.map((element) => element.getAnimations().length)))
        ).toStrictEqual(new Set([1]));
      });
    });
  }
});
