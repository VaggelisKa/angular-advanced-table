import { expect, test } from '@playwright/test';

import { areAmong, cellsDrawnAhead, recordCreatedCells } from '../support/cells-drawn-ahead';

/** The unit tests run without layout, styles and animations. */
test.describe('FEATURE: The cells of the next page, drawn while the browser was idle', () => {
  for (const renderer of ['NatTable', 'NatGrid']) {
    for (const { name, css } of [
      { name: 'a CSS animation', css: '@keyframes enter { from { opacity: 0 } } td { animation: enter 60s; }' },
      { name: '`@starting-style`', css: 'td { opacity: 1; transition: opacity 60s !important; @starting-style { opacity: 0; } }' }
    ]) {
      test.describe(`GIVEN: cells of a ${renderer} that come in with ${name}`, () => {
        test('WHEN: the next page comes, THEN: every cell plays it', async ({ page }) => {
          const surface = page.getByTestId('surface');
          const cells = surface.getByTestId('nat-table-row').locator('td');

          await recordCreatedCells(page);
          await page.goto(`/?fixture=shadow-root&renderer=${renderer}&paged`);
          await expect(page.getByTestId('note-1')).toBeVisible();
          await page.locator('app-root').evaluate(({ shadowRoot }, content) => {
            const sheet = new CSSStyleSheet();

            sheet.replaceSync(content);
            shadowRoot?.adoptedStyleSheets.push(sheet);
          }, css);

          const ready = await cellsDrawnAhead(page);

          await surface.getByTestId('nat-table-pager-next').click();
          await expect(page.getByTestId('note-11')).toBeVisible();

          expect(new Set(await areAmong(cells, ready))).toStrictEqual(new Set([true]));
          expect(
            new Set(await cells.evaluateAll((elements) => elements.map((element) => element.getAnimations().length)))
          ).toStrictEqual(new Set([1]));
        });
      });
    }
  }
});
