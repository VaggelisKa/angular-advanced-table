import { expect, test } from '@playwright/test';

import { waitForTransitions } from '../support/transitions';

for (const { name, table } of [
  { name: 'NatTable', table: 'static' },
  { name: 'NatGrid', table: 'grid' }
]) {
  test.describe('FEATURE: Leave animations in cell templates', () => {
    test.describe(`GIVEN: a ${name} column whose cells have a leave animation`, () => {
      test.describe('WHEN: the column moves', () => {
        test('THEN: the cells move without the animation and stay in the table', async ({ page }) => {
          await page.goto('/?fixture=leave-animation');

          const surface = page.getByTestId(table);
          const cells = surface
            .getByTestId('nat-table-row')
            .first()
            .getByTestId(/^nat-table-cell-/);

          await expect(cells).toHaveText(['1', 'a1', 'b1']);

          await surface.evaluate((element) => {
            element.addEventListener('animationstart', () => element.setAttribute('data-animated', ''));
          });
          await page.getByTestId('move').click();
          await expect(cells).toHaveText(['1', 'b1', 'a1']);

          // Angular starts a leave animation after the render, and removes the element when it ends.
          await page.evaluate(
            async () =>
              new Promise((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(resolve));
              })
          );
          await waitForTransitions(surface);
          await expect(cells).toHaveText(['1', 'b1', 'a1']);
          await expect(surface).not.toHaveAttribute('data-animated');
        });
      });
    });
  });
}
