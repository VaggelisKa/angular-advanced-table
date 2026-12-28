import type { ColumnDef } from '../common/table-features.type';
import type { Stock } from '../test-helpers/grid-focus-host.helper';
import { GridFocusPage, flatColumns } from '../test-helpers/grid-focus-host.helper';

const [name, price, amount] = flatColumns;

const group = (id: string, columns: ColumnDef<Stock>[]): ColumnDef<Stock> => ({ id, header: id, columns });

/** Each header as column index, span and scope. */
const headerRows = (page: GridFocusPage): string[][] =>
  Array.from(page.table().tHead?.rows ?? []).map((row) =>
    Array.from(row.cells).map((cell) => [cell.getAttribute('aria-colindex'), cell.colSpan, cell.scope].join(' '))
  );

describe('FEATURE: Column groups in the header of a grid', () => {
  describe('GIVEN: groups inside a group', () => {
    const nested = [group('all', [name, group('numbers', [price, amount])]), { ...name, id: 'last' }];

    it('THEN: each group header covers all its columns', async () => {
      const page = await GridFocusPage.open((host) => host.columns.set(nested));

      expect(headerRows(page)).toStrictEqual([
        ['1 3 colgroup', '4 1 col'],
        ['1 1 col', '2 2 colgroup', '4 1 col'],
        ['1 1 col', '2 1 col', '3 1 col', '4 1 col']
      ]);
    });

    describe('WHEN: a column in the groups is hidden', () => {
      it('THEN: the group headers cover the columns that are left', async () => {
        const page = await GridFocusPage.open((host) => host.columns.set(nested));

        await page.update((host) => host.state.set({ columnVisibility: { price: false } }));

        expect(headerRows(page)).toStrictEqual([
          ['1 2 colgroup', '3 1 col'],
          ['1 1 col', '2 1 col', '3 1 col'],
          ['1 1 col', '2 1 col', '3 1 col']
        ]);
      });
    });
  });

  describe('GIVEN: a group with one column pinned to the start', () => {
    it('THEN: each part of the group covers its own columns', async () => {
      const page = await GridFocusPage.open((host) => {
        host.columns.set([name, group('all', [price, amount, { ...name, id: 'last' }])]);
        host.state.set({ columnPinning: { start: ['price'], end: [] } });
      });

      expect(headerRows(page)).toStrictEqual([
        ['1 1 col', '2 1 col', '3 2 colgroup'],
        ['1 1 col', '2 1 col', '3 1 col', '4 1 col']
      ]);
    });
  });

  describe('GIVEN: a focused cell in the last column of a group', () => {
    describe('WHEN: the reader goes up to the group header and down again', () => {
      it('THEN: focus stays in the same column', async () => {
        const page = await GridFocusPage.open((host) => host.columns.set([name, group('numbers', [price, amount])]));

        page.cell(0, 'amount').focus();
        await page.press('ArrowUp');
        await page.press('ArrowUp');

        expect(page.focused()).toBe('-/numbers');

        await page.press('ArrowDown');

        expect(page.focused()).toBe('-/amount');
      });
    });

    describe('WHEN: the reader goes sideways from the group header', () => {
      it('THEN: focus goes to the headers next to the group', async () => {
        const page = await GridFocusPage.open((host) =>
          host.columns.set([name, group('numbers', [price, amount]), { ...name, id: 'last' }])
        );

        page.cell(0, 'amount').focus();
        await page.press('Home', { ctrlKey: true });
        await page.press('ArrowRight');

        expect(page.focused()).toBe('-/numbers');

        await page.press('ArrowRight');

        expect(page.focused()).toBe('-/last');

        await page.press('ArrowLeft');

        expect(page.focused()).toBe('-/numbers');
      });
    });
  });

  describe('GIVEN: a group that can be resized', () => {
    it('THEN: its header holds the resize handle in place', async () => {
      const page = await GridFocusPage.open((host) =>
        host.columns.set([{ ...group('numbers', [price, amount]), enableResizing: true }, name])
      );

      expect(page.find('nat-table-resize-handle-numbers').parentElement).toBe(page.find('nat-table-header-numbers'));
      expect(getComputedStyle(page.find('nat-table-header-numbers')).position).toBe('relative');
    });
  });
});
