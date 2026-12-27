import { expect, test } from '@playwright/test';

const kinds = [
  { kind: 'shadow', component: 'a web component' },
  { kind: 'nested', component: 'a web component inside another one' },
  { kind: 'delegating', component: 'a web component that delegates focus' }
];

test.describe('FEATURE: Focus inside a web component in a cell', () => {
  for (const renderer of ['NatTable', 'NatGrid', 'NatList']) {
    for (const { kind, component } of kinds) {
      test.describe(`GIVEN: focus on a field inside ${component} in a ${renderer} cell`, () => {
        for (const { change, name, order } of [
          { change: 'reverse', name: 'rows', order: 'id,name,field,3,2,1' },
          { change: 'move', name: 'columns', order: 'field,id,name,1,2,3' }
        ]) {
          test.describe(`WHEN: the ${name} change places`, () => {
            test('THEN: the field keeps focus and its selection', async ({ page }) => {
              await page.goto(`/?fixture=shadow-focus&renderer=${renderer}&kind=${kind}`);

              const note = page.getByTestId('note').first();

              await note.fill('Call back');
              await note.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 3));

              // A click would move focus to the button.
              await page.getByTestId(change).dispatchEvent('click');

              await expect(page.getByTestId('surface')).toHaveAttribute('data-order', order);

              const focused = page.getByTestId('note').and(page.locator(':focus'));

              await expect(focused).toHaveValue('Call back');
              await expect(focused).toHaveJSProperty('selectionStart', 1);
              await expect(focused).toHaveJSProperty('selectionEnd', 3);
            });
          });
        }
      });
    }
  }

  test.describe('GIVEN: focus on a field inside a web component that creates its controls again when it moves', () => {
    test.describe('WHEN: the rows change places', () => {
      test('THEN: focus stays in the web component', async ({ page }) => {
        await page.goto('/?fixture=shadow-focus&renderer=NatTable&kind=recreated');
        await page.getByTestId('note').first().focus();
        await page.getByTestId('reverse').dispatchEvent('click');

        await expect(page.getByTestId('field').last().getByTestId('clear')).toBeFocused();
      });
    });
  });
});
