import { expect, test } from '@playwright/test';

test.describe('FEATURE: Visible keyboard focus inside a static table cell', () => {
  for (const kind of ['dialog', 'popover'] as const) {
    test.describe(`GIVEN: a web component that opens a native ${kind} in a wrapping cell`, () => {
      test.describe('WHEN: the reader opens it with Enter and closes it with Escape', () => {
        test('THEN: the cell stays unclipped and the row keeps its height and highlight', async ({ page }) => {
          await page.goto('/?fixture=shadow-focus&renderer=NatTable&kind=shadow');

          const row = page.getByTestId('nat-table-row').filter({ hasText: 'Order 1' });
          const cell = row.getByTestId('nat-table-cell-field');
          const field = cell.getByTestId('field');
          const trigger = field.getByTestId('clear');
          const input = page.getByTestId('details');
          const height = async (): Promise<number> => row.evaluate((element) => element.getBoundingClientRect().height);

          await field.evaluate((element, type) => {
            const panel = document.createElement(type === 'dialog' ? 'dialog' : 'div');
            const control = document.createElement('input');
            const label = document.createElement('span');

            label.textContent = 'Review the completed order and its delivery instructions before saving.';
            label.dataset['testid'] = 'description';
            control.dataset['testid'] = 'details';
            control.setAttribute('aria-label', 'Delivery instructions');
            panel.setAttribute('aria-label', 'Order details');

            if (type === 'popover') {
              panel.popover = 'auto';
              panel.setAttribute('role', 'dialog');
            }

            panel.append(control);
            element.after(label, panel);
            element.addEventListener('click', () => {
              if (panel instanceof HTMLDialogElement) panel.showModal();
              else panel.showPopover();

              control.focus();
            });
          }, kind);

          await page.getByTestId('move').focus();
          await trigger.focus();
          await expect(cell).toHaveCSS('overflow', 'visible');

          const initialHeight = await height();
          const lines = async (): Promise<number> =>
            page.getByTestId('description').evaluate((label) => label.getClientRects().length);
          const initialLines = await lines();

          expect(initialLines).toBeGreaterThan(1);
          await page.keyboard.press('Enter');
          await expect(input).toBeFocused();
          await expect(row).toHaveCSS('background-color', 'rgba(128, 128, 128, 0.12)');
          await expect(cell).toHaveCSS('overflow', 'visible');
          await expect(page.getByTestId('nat-table-static-region')).not.toHaveCSS('border-top-color', 'rgba(128, 128, 128, 0.24)');
          expect(await height()).toBe(initialHeight);
          expect(await lines()).toBe(initialLines);

          await page.keyboard.press('Escape');
          await expect(input).toBeHidden();
          await expect(trigger).toBeFocused();
          await expect(cell).toHaveCSS('overflow', 'visible');
          expect(await height()).toBe(initialHeight);
          await page.getByTestId('move').focus();
          await expect(cell).toHaveCSS('overflow', 'hidden');
        });
      });
    });
  }
});
