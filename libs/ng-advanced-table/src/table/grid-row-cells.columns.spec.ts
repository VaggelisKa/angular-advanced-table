import { GridRows } from '../test-helpers/grid-row-host.helper';
import { fields } from '../test-helpers/static-row-host.helper';

describe('FEATURE: grid row cells when columns change', () => {
  let host: GridRows['host'];
  let rows: GridRows['rows'];
  let cells: GridRows['cells'];
  let texts: GridRows['texts'];
  let checkedBy: GridRows['checkedBy'];
  let replaceColumn: GridRows['replaceColumn'];

  beforeEach(async () => {
    ({ host, rows, cells, texts, checkedBy, replaceColumn } = await GridRows.render());
  });

  afterEach(() => vi.restoreAllMocks());

  const columnIds = (row: HTMLElement): (string | undefined)[] =>
    Array.from(row.children, (cell) => (cell as HTMLElement).dataset['columnId']);
  const columnNumbers = (row: HTMLElement): (string | null)[] =>
    Array.from(row.children, (cell) => cell.getAttribute('aria-colindex'));

  describe('GIVEN: a grid with only text fields', () => {
    describe('WHEN: one column is resized', () => {
      it('THEN: it updates only that column', async () => {
        const checked = await checkedBy(() => host.state.set({ columnSizing: { price: 210 } }));

        expect(new Set(checked)).toStrictEqual(new Set(['price']));
        expect(cells('price').map((cell) => cell.style.width)).toStrictEqual(Array.from({ length: 4 }, () => '210px'));
        expect(cells('field0').map((cell) => cell.style.width)).toStrictEqual(Array.from({ length: 4 }, () => '132px'));
      });
    });

    describe('WHEN: a column in the middle is pinned and unpinned', () => {
      it('THEN: it moves and restyles that column and leaves the other cells alone', async () => {
        const [first] = rows();
        const before = new Set(first.children);
        const pinned = await checkedBy(() => host.state.set({ columnPinning: { start: ['field3'], end: [] } }));

        expect(new Set(pinned)).toStrictEqual(new Set(['field3']));
        expect(rows().map(columnIds)).toStrictEqual(
          Array.from({ length: 4 }, () => ['field3', ...fields.filter((id) => id !== 'field3')])
        );
        expect(cells('field3').every((cell) => cell.classList.contains('is-pinned-left'))).toBe(true);
        expect(new Set(first.children)).toStrictEqual(before);

        await checkedBy(() => host.state.set({ columnPinning: { start: [], end: [] } }));

        expect(columnIds(first)).toStrictEqual(fields);
        expect(cells('field3').some((cell) => cell.classList.contains('is-pinned-left'))).toBe(false);
      });
    });

    describe('WHEN: columns move while a cell between them has focus', () => {
      it.each([
        ['from the first place to the last', [...fields.slice(1), fields[0]]],
        ['from the last place to the first', [fields[11], ...fields.slice(0, 11)]]
      ])('THEN: it moves one column %s and keeps the focus', async (_, columnOrder) => {
        const [, cell] = cells('field2');

        cell.focus();
        await checkedBy(() => host.state.set({ columnOrder }));

        expect(rows().map(columnIds)).toStrictEqual(Array.from({ length: 4 }, () => columnOrder));
        expect(document.activeElement).toBe(cell);
      });

      it('THEN: it follows any order', async () => {
        const orders = [fields.toReversed(), [...fields.slice(6), ...fields.slice(0, 6)], fields];

        for (const columnOrder of orders) {
          await checkedBy(() => host.state.set({ columnOrder }));

          expect(rows().map(columnIds)).toStrictEqual(Array.from({ length: 4 }, () => columnOrder));
          expect(texts('id')).toStrictEqual(['item-0', 'item-1', 'item-2', 'item-3']);
          expect(columnNumbers(rows()[0])).toStrictEqual(fields.map((_, index) => String(index + 1)));
          expect(await checkedBy(() => host.rows.update((data) => [...data]))).toStrictEqual([]);
        }
      });

      it('THEN: it still renders a later edit in moved and unmoved cells', async () => {
        await checkedBy(() => host.state.set({ columnOrder: [fields[11], ...fields.slice(0, 11)] }));

        const checked = await checkedBy(() => host.rows.update((data) => data.with(1, { ...data[1], [fields[11]]: 81, price: 82 })));

        expect(checked).toStrictEqual([fields[11], 'price']);
        expect(texts(fields[11])[1]).toBe('81');
        expect(texts('price')[1]).toBe('82');
      });
    });

    describe('WHEN: a column pinned to both sides is resized', () => {
      it('THEN: it keeps both cells of that column', async () => {
        const columnPinning = { start: ['field3'], end: ['field3'] };

        await checkedBy(() => host.state.set({ columnPinning }));
        const before = cells('field3');

        await checkedBy(() => host.state.set({ columnPinning, columnSizing: { field3: 210 } }));

        expect(before).toHaveLength(8);
        expect(cells('field3')).toStrictEqual(before);
        expect(before.map((cell) => cell.style.width)).toStrictEqual(Array.from({ length: 8 }, () => '210px'));
      });
    });

    describe('WHEN: a column is pinned to both sides and then unpinned', () => {
      it('THEN: it removes the extra cell', async () => {
        await checkedBy(() => host.state.set({ columnPinning: { start: ['field3'], end: ['field3'] } }));
        await checkedBy(() => host.state.set({ columnPinning: { start: [], end: [] } }));

        expect(rows().map(columnIds)).toStrictEqual(Array.from({ length: 4 }, () => fields));
        expect(columnNumbers(rows()[0])).toStrictEqual(fields.map((_, index) => String(index + 1)));
      });
    });

    describe('WHEN: a column is hidden, its data changes and it is shown again', () => {
      it('THEN: it drops and restores that column with current values', async () => {
        const [first] = rows();
        const [id] = cells('id');

        expect(await checkedBy(() => host.state.set({ columnVisibility: { price: false } }))).toStrictEqual([]);
        expect(columnIds(first)).toStrictEqual(fields.filter((field) => field !== 'price'));

        await checkedBy(() => host.rows.update((data) => data.with(0, { ...data[0], price: 55 })));

        const shown = await checkedBy(() => host.state.set({ columnVisibility: {} }));

        expect(new Set(shown)).toStrictEqual(new Set(['price']));
        expect(columnIds(first)).toStrictEqual(fields);
        expect(texts('price')).toStrictEqual(['55', '1', '2', '3']);
        expect(cells('id')[0]).toBe(id);
      });
    });

    describe('WHEN: a column becomes the row header', () => {
      it('THEN: it replaces that column with header cells in the same place', async () => {
        await checkedBy(() => replaceColumn('price', { meta: { rowHeader: true } }));

        expect(cells('price').map((cell) => [cell.tagName, cell.getAttribute('role'), cell.getAttribute('scope')])).toStrictEqual(
          Array.from({ length: 4 }, () => ['TH', 'rowheader', 'row'])
        );
        expect(columnIds(rows()[0])).toStrictEqual(fields);
        expect(texts('price')).toStrictEqual(['0', '1', '2', '3']);
      });
    });
  });
});
