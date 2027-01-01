import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { areAmong, cellsDrawnAhead, recordCreatedCells } from '../support/cells-drawn-ahead';

const thirdRow = (page: Page): Locator => page.getByTestId('nat-table-row').filter({ has: page.getByTestId('note-3') });

test.describe('FEATURE: Focus in tables inside the shadow root of an app component', () => {
  for (const renderer of ['NatTable', 'NatGrid', 'virtual NatGrid', 'NatList']) {
    test.describe(`GIVEN: focus on a field in a ${renderer}`, () => {
      for (const { change, name, layout } of [
        { change: 'reverse-columns', name: 'columns change places', layout: ' | note,name,id | 3' },
        { change: 'pin-note', name: 'column is pinned', layout: 'note | id,name,note | 3' },
        { change: 'move-row', name: 'row moves', layout: ' | id,name,note | 2' }
      ]) {
        test.describe(`WHEN: the ${name}`, () => {
          test('THEN: the field keeps focus and its text', async ({ page }) => {
            await page.goto(`/?fixture=shadow-root&renderer=${renderer}`);

            const note = page.getByTestId('note-3');

            await note.fill('Call back');
            // A click would move focus to the button.
            await page.getByTestId(change).dispatchEvent('click');

            await expect(page.getByTestId('surface')).toHaveAttribute('data-layout', layout);
            await expect(note).toBeFocused();
            await expect(note).toHaveValue('Call back');
          });
        });
      }
    });
  }

  for (const renderer of ['NatTable', 'NatGrid']) {
    test.describe(`GIVEN: the next page of a ${renderer}, with cells that it drew while the browser was idle`, () => {
      test.describe('WHEN: the columns change places', () => {
        test('THEN: a field in such a cell keeps focus and its text', async ({ page }) => {
          const surface = page.getByTestId('surface');
          const note = page.getByTestId('note-13');

          await recordCreatedCells(page);
          await page.goto(`/?fixture=shadow-root&renderer=${renderer}&paged`);
          await expect(page.getByTestId('note-1')).toBeVisible();

          const ready = await cellsDrawnAhead(page);

          await surface.getByTestId('nat-table-pager-next').click();
          await note.fill('Call back');
          expect(await areAmong(surface.getByTestId('nat-table-cell-note').filter({ has: note }), ready)).toStrictEqual([true]);

          await page.getByTestId('reverse-columns').dispatchEvent('click');

          await expect(surface).toHaveAttribute('data-layout', ' | note,name,id | 3');
          await expect(note).toBeFocused();
          await expect(note).toHaveValue('Call back');
        });
      });
    });
  }

  for (const renderer of ['NatGrid', 'virtual NatGrid']) {
    test.describe(`GIVEN: focus on a cell of a ${renderer}`, () => {
      test.describe('WHEN: the columns change places', () => {
        test('THEN: the same cell keeps focus, and arrow keys go on from it', async ({ page }) => {
          await page.goto(`/?fixture=shadow-root&renderer=${renderer}`);

          const row = thirdRow(page);

          await row.getByTestId('nat-table-cell-id').focus();
          await page.getByTestId('reverse-columns').dispatchEvent('click');

          await expect(page.getByTestId('surface')).toHaveAttribute('data-layout', ' | note,name,id | 3');
          await expect(row.getByTestId('nat-table-cell-id')).toBeFocused();

          await page.keyboard.press('ArrowLeft');

          await expect(row.getByTestId('nat-table-cell-name')).toBeFocused();
        });
      });
    });

    test.describe(`GIVEN: focus on a header of a ${renderer}`, () => {
      test.describe('WHEN: the columns change places', () => {
        test('THEN: the header keeps focus', async ({ page }) => {
          await page.goto(`/?fixture=shadow-root&renderer=${renderer}`);

          const sort = page.getByTestId('nat-table-header-id').first().getByRole('button').first();

          await sort.focus();
          await page.getByTestId('reverse-columns').dispatchEvent('click');

          await expect(page.getByTestId('surface')).toHaveAttribute('data-layout', ' | note,name,id | 3');
          await expect(sort).toBeFocused();
        });
      });
    });
  }

  test.describe('GIVEN: focus on a cell of a virtual NatGrid', () => {
    test.describe('WHEN: its row is removed', () => {
      test('THEN: a cell in the same column gets focus', async ({ page }) => {
        await page.goto('/?fixture=shadow-root&renderer=virtual NatGrid');
        await thirdRow(page).getByTestId('nat-table-cell-name').focus();
        await page.getByTestId('remove-row').dispatchEvent('click');

        await expect(page.getByTestId('surface')).toHaveAttribute('data-layout', ' | id,name,note | 4');
        await expect(page.getByTestId('nat-table-cell-name').and(page.locator(':focus'))).toHaveCount(1);
      });
    });
  });

  for (const pager of ['nat-table-pager', 'nat-table-pagination']) {
    test.describe(`GIVEN: focus on the Next button of ${pager}`, () => {
      test.describe('WHEN: the last page arrives and disables it', () => {
        test('THEN: Previous gets focus', async ({ page }) => {
          await page.goto('/?fixture=shadow-root&renderer=NatTable');

          const next = page.getByTestId(`${pager}-next`);

          await next.press('Enter');

          await expect(next).toBeDisabled();
          await expect(page.getByTestId(`${pager}-previous`)).toBeFocused();
        });
      });
    });
  }
});
