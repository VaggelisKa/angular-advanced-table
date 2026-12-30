import type { Locator, Page } from '@playwright/test';
import { expect, test } from '@playwright/test';

const FOCUSED_ROW = 'rgba(128, 128, 128, 0.12)';
const REGION_BORDER = 'rgba(128, 128, 128, 0.24)';

const expectVisibleFocus = async (page: Page, visible: boolean): Promise<void> => {
  const cell: Locator = page.getByTestId('nat-table-cell-field').first();
  const overflow = visible ? 'visible' : 'hidden';
  const region = page.getByTestId(/^nat-table-(static-)?region$/);

  if (visible) await expect(region).not.toHaveCSS('border-top-color', REGION_BORDER);
  else await expect(region).toHaveCSS('border-top-color', REGION_BORDER);

  await expect(cell).toHaveCSS('overflow', overflow);
  await expect(cell.getByTestId('field').locator('..')).toHaveCSS('overflow', overflow);
};

test.describe('FEATURE: Visible focus inside a web component in a cell', () => {
  for (const renderer of ['NatTable', 'NatGrid']) {
    for (const { kind, component } of [
      { kind: 'shadow', component: 'a web component' },
      { kind: 'nested', component: 'a web component inside another one' }
    ]) {
      test.describe(`GIVEN: a button and a field inside ${component} in a ${renderer} cell`, () => {
        test.beforeEach(async ({ page }) => {
          await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=${kind}`);
          await expectVisibleFocus(page, false);
        });

        test.describe('WHEN: the button gets keyboard focus and loses it again', () => {
          test('THEN: its row is highlighted and its focus ring is not cut off until then', async ({ page }) => {
            const row = page.getByTestId('nat-table-row').first();

            await page.getByTestId('move').focus();
            await page.getByTestId('clear').first().focus();

            await expect(row).toHaveCSS('background-color', FOCUSED_ROW);
            await expectVisibleFocus(page, true);

            await page.getByTestId('move').focus();

            await expect(row).not.toHaveCSS('background-color', FOCUSED_ROW);
            await expectVisibleFocus(page, false);
          });
        });

        test.describe('WHEN: the reader clicks the button, goes to the field with Tab and clicks the button again', () => {
          test('THEN: only the keyboard focus counts, as with a plain button', async ({ page }) => {
            const button = page.getByTestId('clear').first();

            await button.click();
            await expect(button).toBeFocused();
            await expectVisibleFocus(page, false);

            await page.keyboard.press('Tab');
            await expect(page.getByTestId('note').first()).toBeFocused();
            await expectVisibleFocus(page, true);

            await button.click();
            await expect(button).toBeFocused();
            await expectVisibleFocus(page, false);
          });
        });

        test.describe('WHEN: the rows change places while the button has keyboard focus', () => {
          test('THEN: the highlight moves along with the row', async ({ page }) => {
            await page.getByTestId('clear').first().focus();
            await page.getByTestId('reverse').dispatchEvent('click');

            await expect(page.getByTestId('nat-table-row').last()).toHaveCSS('background-color', FOCUSED_ROW);
            await expect(page.getByTestId('nat-table-row').first()).not.toHaveCSS('background-color', FOCUSED_ROW);
          });
        });

        test.describe('WHEN: the reader presses the mouse on the button and releases it elsewhere', () => {
          test('THEN: the visible focus of the field goes away', async ({ page }) => {
            await page.getByTestId('note').first().focus();
            await expectVisibleFocus(page, true);

            await page.getByTestId('clear').first().hover();
            await page.mouse.down();
            await page.getByTestId('move').hover();
            await page.mouse.up();

            await expect(page.getByTestId('clear').first()).toBeFocused();
            await expectVisibleFocus(page, false);
          });
        });
      });
    }

    test.describe(`GIVEN: a web component in a ${renderer} cell with a button that moves focus to its field a moment later`, () => {
      test.describe('WHEN: the reader clicks the button', () => {
        test('THEN: the visible focus of the field shows', async ({ page }) => {
          await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=refocusing`);
          await expectVisibleFocus(page, false);
          await page.getByTestId('clear').first().click();

          await expect(page.getByTestId('note').first()).toBeFocused();
          await expectVisibleFocus(page, true);
        });
      });
    });

    test.describe(`GIVEN: focus on a field inside a web component in a ${renderer} cell that can have focus itself`, () => {
      test.describe('WHEN: the reader clicks the label, which focuses the component', () => {
        test('THEN: the visible focus of the field goes away', async ({ page }) => {
          await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=focusable`);
          await page.getByTestId('note').first().focus();
          await expectVisibleFocus(page, true);

          await page.getByTestId('label').first().click();

          await expect(page.getByTestId('note').first()).not.toBeFocused();
          await expectVisibleFocus(page, false);
        });
      });
    });
  }
});
