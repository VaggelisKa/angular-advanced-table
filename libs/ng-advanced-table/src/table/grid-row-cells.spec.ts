import { Component, input } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { Row } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { GridRows } from '../test-helpers/grid-row-host.helper';
import type { Product } from '../test-helpers/static-row-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

@Component({ selector: 'test-badge', template: '<b data-testid="badge">{{ value() }}</b>' })
class Badge {
  public readonly value = input.required<number>();
}

describe('FEATURE: grid row cells', () => {
  let fixture: GridRows['fixture'];
  let host: GridRows['host'];
  let body: GridRows['body'];
  let rows: GridRows['rows'];
  let cells: GridRows['cells'];
  let texts: GridRows['texts'];
  let checkedBy: GridRows['checkedBy'];
  let replaceColumn: GridRows['replaceColumn'];

  beforeEach(async () => {
    ({ fixture, host, body, rows, cells, texts, checkedBy, replaceColumn } = await GridRows.render());
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a grid with only text fields', () => {
    describe('WHEN: one record is replaced', () => {
      it('THEN: it checks only the edited cell and builds no TanStack cells', async () => {
        const rowPrototype = Object.getPrototypeOf(host.grid().table.getRowModel().rows[0]) as Row<Product>;
        const built = vi.spyOn(rowPrototype, 'getAllCellsByColumnId');
        const before = [...body().querySelectorAll('*')];

        const checked = await checkedBy(() => host.rows.update((data) => data.with(1, { ...data[1], price: 70 })));

        expect(checked).toStrictEqual(['price']);
        expect(built).not.toHaveBeenCalled();
        expect(texts('price')).toStrictEqual(['0', '70', '2', '3']);
        expect([...body().querySelectorAll('*')]).toStrictEqual(before);
      });

      it('THEN: it activates the row with the new record', async () => {
        const clone = { ...host.rows()[1] };

        expect(await checkedBy(() => host.rows.update((data) => data.with(1, clone)))).toStrictEqual([]);

        cells('price')[1].click();

        expect(host.activated).toBe(clone);
      });
    });

    describe('WHEN: a record is changed in place and the data array is replaced', () => {
      it('THEN: it renders the new value', async () => {
        const checked = await checkedBy(() => {
          host.rows()[2].price = 90;
          host.rows.update((data) => [...data]);
        });

        expect(checked).toStrictEqual(['price']);
        expect(texts('price')).toStrictEqual(['0', '1', '90', '3']);
      });
    });

    describe('WHEN: the rows are reversed', () => {
      it('THEN: it moves the rows and renumbers rows and cells without checking a cell', async () => {
        const before = rows();

        expect(await checkedBy(() => host.rows.update((data) => data.toReversed()))).toStrictEqual([]);

        expect(rows()).toStrictEqual(before.toReversed());
        expect(texts('price')).toStrictEqual(['3', '2', '1', '0']);
        expect(rows().map((row) => row.getAttribute('aria-rowindex'))).toStrictEqual(['2', '3', '4', '5']);
        expect(cells('price').map((cell) => cell.getAttribute('aria-rowindex'))).toStrictEqual(['2', '3', '4', '5']);
      });
    });

    describe('WHEN: the selection changes', () => {
      it('THEN: it updates the rows without checking a cell', async () => {
        expect(await checkedBy(() => host.state.set({ rowSelection: { 'item-2': true } }))).toStrictEqual([]);

        expect(rows().map((row) => row.getAttribute('aria-selected'))).toStrictEqual(['false', 'false', 'true', 'false']);
      });
    });

    describe('WHEN: focus moves with the keyboard after an edit', () => {
      it('THEN: it keeps the focused cell and one tab stop', async () => {
        const [, cell] = cells('price');

        cell.focus();
        await fixture.whenStable();
        await checkedBy(() => host.rows.update((data) => data.with(1, { ...data[1], price: 70 })));

        expect(document.activeElement).toBe(cell);
        expect(cell.tabIndex).toBe(0);

        const checked = await checkedBy(() =>
          cell.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        );

        expect(checked).toStrictEqual([]);
        expect(document.activeElement).toBe(cells('price')[2]);
        expect([...body().querySelectorAll('[tabindex="0"]')]).toStrictEqual([cells('price')[2]]);
      });
    });

    describe('WHEN: a text value is rendered', () => {
      it('THEN: it has the same surrounding spaces as the output of a text renderer', async () => {
        await checkedBy(() => replaceColumn('field0', { cell: (info) => info.getValue<number>() }));

        expect(cells('price')[1].textContent).toBe(' 1 ');
        expect(cells('field0')[1].textContent).toBe(' 1 ');
      });
    });

    describe('WHEN: a value stops and starts being text', () => {
      it('THEN: it keeps the focused cell and shows the current value', async () => {
        const [cell] = cells('price');
        const show = async (price: unknown): Promise<string> => {
          await checkedBy(() => host.rows.update((data) => data.with(0, { ...data[0], price: price as number })));

          return cell.textContent.trim();
        };

        cell.focus();

        expect(await show(null)).toBe('');
        expect(await show(12)).toBe('12');
        expect(await show(new Date(0))).toBe(new Date(0).toString());
        expect(await show(12)).toBe('12');
        expect(cells('price')[0]).toBe(cell);
        expect(document.activeElement).toBe(cell);
      });
    });
  });

  describe('GIVEN: a grid with a custom renderer next to text fields', () => {
    describe('WHEN: one record is replaced', () => {
      it('THEN: it checks the renderers and only the edited text', async () => {
        await checkedBy(() =>
          replaceColumn('field0', { cell: (info) => flexRenderComponent(Badge, { inputs: { value: info.getValue<number>() } }) })
        );
        const badges = queryAll(fixture, '[data-testid="badge"]');
        const checked = await checkedBy(() => host.rows.update((data) => data.with(3, { ...data[3], price: 8, field0: 9 })));

        expect(checked.filter((id) => id !== 'field0')).toStrictEqual(['price']);
        expect(queryAll(fixture, '[data-testid="badge"]')).toStrictEqual(badges);
        expect(badges.map((badge) => badge.textContent)).toStrictEqual(['0', '1', '2', '9']);
        expect(texts('price')).toStrictEqual(['0', '1', '2', '8']);
      });

      it('THEN: it adds no text around the renderer', async () => {
        await checkedBy(() =>
          replaceColumn('field0', { cell: (info) => flexRenderComponent(Badge, { inputs: { value: info.getValue<number>() } }) })
        );

        expect(cells('field0').map((cell) => cell.textContent)).toStrictEqual(['0', '1', '2', '3']);
      });
    });

    describe('WHEN: the column gets another width or sort indicator', () => {
      it.each<Partial<NatTableUserState>>([{ columnSizing: { field0: 240 } }, { sorting: [{ id: 'field0', desc: false }] }])(
        'THEN: it keeps what the renderer drew: %o',
        async (state) => {
          await checkedBy(() =>
            replaceColumn('field0', { cell: (info) => flexRenderComponent(Badge, { inputs: { value: info.getValue<number>() } }) })
          );
          const badges = queryAll(fixture, '[data-testid="badge"]');
          const checked = await checkedBy(() => host.state.set(state));

          expect(checked).toContain('field0');
          expect(badges.map((badge) => badge.isConnected)).toStrictEqual([true, true, true, true]);
        }
      );
    });

    describe('WHEN: the renderer reads state outside the record', () => {
      it('THEN: it runs again for every row on new data', async () => {
        let rate = 1;

        await checkedBy(() => replaceColumn('field0', { cell: (info) => info.getValue<number>() * rate }));
        rate = 10;
        await checkedBy(() => host.rows.update((data) => [...data]));

        expect(texts('field0')).toStrictEqual(['0', '10', '20', '30']);
      });
    });

    describe('WHEN: the renderer of an earlier cell throws while its row is updated', () => {
      it('THEN: the next update still renders the text after it', async () => {
        let broken = false;

        await checkedBy(() =>
          replaceColumn('id', {
            cell: (info) => {
              if (broken) throw new Error('Broken renderer');

              return info.getValue<string>();
            }
          })
        );

        const edited = host.rows().map((row) => ({ ...row, price: row.price + 50 }));

        broken = true;
        host.rows.set(edited);
        expect(() => fixture.detectChanges()).toThrow('Broken renderer');
        broken = false;
        await checkedBy(() => host.rows.set([...edited]));

        expect(texts('price')).toStrictEqual(['50', '51', '52', '53']);
      });
    });
  });

  describe('GIVEN: a grid with a projected editor', () => {
    describe('WHEN: other records change and the rows are reversed', () => {
      it('THEN: it keeps each editor and its draft and passes on the new row index', async () => {
        await checkedBy(() => host.editor.set(true));
        const editors = queryAll<HTMLInputElement>(fixture, '[data-testid="price-editor"]');

        editors[1].focus();
        editors[1].value = 'draft';
        await checkedBy(() => host.rows.update((data) => data.with(2, { ...data[2], price: 44, field5: 6 })));

        expect(document.activeElement).toBe(editors[1]);
        expect(editors.map((editor) => editor.value)).toStrictEqual(['0', 'draft', '44', '3']);
        expect(texts('field5')).toStrictEqual(['0', '1', '6', '3']);

        await checkedBy(() => host.rows.update((data) => data.toReversed()));

        expect(queryAll(fixture, '[data-testid="price-editor"]')).toStrictEqual(editors.toReversed());
        expect(editors.map((editor) => editor.getAttribute('aria-label'))).toStrictEqual(['Price 3', 'Price 2', 'Price 1', 'Price 0']);

        await checkedBy(() => host.editor.set(false));

        expect(texts('price')).toStrictEqual(['3', '44', '1', '0']);
      });
    });
  });
});
