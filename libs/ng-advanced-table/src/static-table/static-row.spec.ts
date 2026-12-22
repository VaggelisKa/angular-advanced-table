import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { Row } from '../common/table-features.type';
import type { Product } from '../test-helpers/static-row-host.helper';
import { StaticRowHost, columns, fields, products } from '../test-helpers/static-row-host.helper';

const byTestId = (fixture: ComponentFixture<StaticRowHost>, id: string): HTMLElement[] => [
  ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)
];

const prices = (fixture: ComponentFixture<StaticRowHost>): string[] =>
  byTestId(fixture, 'nat-table-cell-price').map((cell) => cell.textContent.trim());

describe('FEATURE: immutable static rows', () => {
  let fixture: ComponentFixture<StaticRowHost>;
  let host: StaticRowHost;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(StaticRowHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: twelve plain fields per row', () => {
    describe('WHEN: data changes without a new column plan', () => {
      // Mounting and updating all 6,000 cells in jsdom took 5.5 s on CI.
      // Guard the work performed, independent of runner speed.
      it('THEN: it checks only replaced rows and constructs no cells', { timeout: 20_000 }, async () => {
        host.rows.set(products(500));
        await fixture.whenStable();

        // Observe TanStack work on this table, including rows created after each replacement.
        const table = host.renderer().table;
        const read = vi.spyOn(Object.getPrototypeOf(table.getRowModel().rows[0]) as Row<Product>, 'getValue');
        const { _cellInstanceInitFns: initializers } = table;
        const built = vi.fn();
        const mounted = byTestId(fixture, 'nat-table-row');

        initializers.push(built);

        // The row directive already chooses the text template. Allow its anchor
        // and the two native cell loops, without another conditional per row.
        expect(mounted).toHaveLength(500);
        expect(mounted.every((row) => row.childNodes.length <= fields.length + 3)).toBe(true);

        const update = async (rows: Product[], changed: Product[]): Promise<void> => {
          read.mockClear();
          host.rows.set(rows);
          await fixture.whenStable();

          expect(read).toHaveBeenCalledTimes(changed.length * fields.length);
          const checked = new Set(read.mock.contexts.map((row) => (row as Row<Product>).original));

          expect(checked.size).toBe(changed.length);
          expect(changed.every((record) => checked.has(record))).toBe(true);
          expect(built).not.toHaveBeenCalled();
          expect(prices(fixture)).toStrictEqual(rows.map((row) => String(row.price)));
        };

        for (let index = 0; index < 10; index++) {
          const edit = { ...host.rows()[index], price: 200 + index };

          await update(host.rows().with(index, edit), [edit]);
        }

        const patch = host.rows().map((row, i) => (i % 10 === 0 ? { ...row, price: row.price + 1 } : row));

        await update(
          patch,
          patch.filter((_, i) => i % 10 === 0)
        );
        await update([...patch], []);
        await update(patch.toReversed(), []);

        const clones = host.rows().map((row) => ({ ...row }));

        const writes: MutationRecord[] = [];
        const changes = new MutationObserver((batch) => writes.push(...batch));

        mounted.forEach((row) => changes.observe(row, { subtree: true, childList: true, characterData: true, attributes: true }));
        await update(clones, clones);
        expect(writes).toHaveLength(0);

        const replaced = clones.map((row) => ({ ...row, price: row.price + 1 }));

        await update(replaced, replaced);
        changes.disconnect();
        expect(writes).toHaveLength(500);
        expect(writes.every((mutation) => mutation.type === 'characterData')).toBe(true);

        await update([...replaced], []);
        await update([], []);
        expect(mounted.every((row) => !row.isConnected)).toBe(true);
      });
    });
  });

  describe('GIVEN: a keyed static table', () => {
    beforeEach(async () => {
      await fixture.whenStable();
    });

    describe('WHEN: a selected record gets a new price and moves in sort order', () => {
      it('THEN: it keeps the keyed row and exposes the new record for clicks, selection and export', async () => {
        host.state.set({ rowSelection: { 'item-0': true }, sorting: [{ id: 'price', desc: false }] });
        await fixture.whenStable();

        const first = byTestId(fixture, 'nat-table-row')[0];
        const replacement = { ...host.rows()[0], price: 40 };

        host.rows.update((rows) => rows.with(0, replacement));
        await fixture.whenStable();

        const table = host.renderer().table;

        expect(prices(fixture)).toStrictEqual(['1', '2', '40']);
        expect(byTestId(fixture, 'nat-table-row')[2]).toBe(first);
        expect(first.dataset['selected']).toBe('true');
        expect(table.getSelectedRowModel().rows[0].original).toBe(replacement);
        expect(table.getCoreRowModel().rows[0].getValue('price')).toBe(40);
        first.click();
        expect(host.activated).toBe(replacement);
      });
    });

    describe('WHEN: an equal clone replaces a row and the query changes', () => {
      it('THEN: it keeps the row node but sends the current TanStack row on activation', async () => {
        const first = byTestId(fixture, 'nat-table-row')[0];
        const clone = { ...host.rows()[0] };

        host.rows.update((rows) => rows.with(0, clone));
        await fixture.whenStable();
        first.click();
        expect(host.activated).toBe(clone);
        expect(host.renderer().table.getRow(clone.id).original).toBe(clone);

        host.state.set({ columnFilters: [{ id: 'id', value: 'item-0' }] });
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-row')).toHaveLength(1);
        expect(byTestId(fixture, 'nat-table-row')[0]).toBe(first);
      });
    });

    describe('WHEN: only the locale changes', () => {
      it('THEN: it invalidates every row even when records and columns are unchanged', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();

        const row = host.renderer().table.getRowModel().rows[0];
        const read = vi.spyOn(Object.getPrototypeOf(row) as Row<Product>, 'getValue');

        host.locale.set('en-US');
        await fixture.whenStable();

        expect(host.renderer().localeId()).toBe('en-US');
        expect(read).toHaveBeenCalledTimes(host.rows().length * fields.length);
      });
    });

    describe.each(['object', 'callable'])('WHEN: a plain field needs %s formatting', (kind) => {
      it('THEN: it keeps that row live while its primitive neighbors stay unchanged', async () => {
        let label = 'first';
        const format = { toString: (): string => label };
        const callback = vi.fn();
        const field0 = kind === 'callable' ? Object.assign(callback, format) : format;

        host.rows.update((rows) => rows.with(0, { ...rows[0], field0 }));
        await fixture.whenStable();

        const text = (): string => byTestId(fixture, 'nat-table-cell-field0')[0].textContent.trim();

        expect(text()).toBe('first');
        label = 'second';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(text()).toBe('second');
        expect(callback).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: a second row header moves from the start to the middle of the visible fields', () => {
      it('THEN: it keeps headers and data in column order even with no headers or no data columns', async () => {
        const [id, price, other] = columns;
        const second = { ...other, meta: { rowHeader: true } };
        const first = byTestId(fixture, 'nat-table-row')[0];

        for (const layout of [[id, second, price], [price, second, id], [price], [second, id]]) {
          host.columns.set(layout);
          await fixture.whenStable();

          expect(byTestId(fixture, 'nat-table-row')[0]).toBe(first);
          const cells = [...first.querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]')];

          expect(cells.map((cell) => cell.dataset['columnId'])).toStrictEqual(layout.map((column) => column.header));
          expect(cells.map((cell) => cell.textContent.trim())).toStrictEqual(
            layout.map((column) => String(host.rows()[0][String(column.header)]))
          );
          expect(cells.map((cell) => cell.getAttribute('scope'))).toStrictEqual(
            layout.map((column) => (column.meta?.rowHeader ? 'row' : null))
          );
        }
      });
    });

    describe('WHEN: the same key alternates between primitive and fallback values', () => {
      it('THEN: it refreshes the text, keeps the row and uses each getter once', async () => {
        const first = byTestId(fixture, 'nat-table-row')[0];

        for (const value of [false, null, '', undefined, 0n, Symbol('stock'), Number.NaN, 123]) {
          const plain = ['boolean', 'string', 'number', 'bigint'].includes(typeof value);
          const getter = vi.fn(() => value);
          const replacement = Object.defineProperty({ ...host.rows()[0] }, 'field9', { get: getter, enumerable: true });

          host.rows.update((rows) => rows.with(0, replacement));
          await fixture.whenStable();

          expect(byTestId(fixture, 'nat-table-row')[0]).toBe(first);
          expect(byTestId(fixture, 'nat-table-cell-field9')[0].textContent.trim()).toBe(String(value ?? ''));
          expect(getComputedStyle(first).isolation === 'isolate').toBe(plain);
          expect(getter).toHaveBeenCalledTimes(1);
        }
      });
    });

    describe('WHEN: a skipped row gains and loses a pinned column', () => {
      it('THEN: it switches the row header between plain clipping and sticky layout without replacing the record', async () => {
        const header = (): HTMLElement => byTestId(fixture, 'nat-table-cell-id')[0];

        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(true);

        host.state.set({ columnPinning: { start: ['id'], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(false);
        expect(header().style.insetInlineStart).toBe('0px');

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(true);
        expect(header().style.insetInlineStart).toBe('');
      });
    });

    describe('WHEN: column definitions, visibility and grouping change', () => {
      it('THEN: it refreshes the same records with current layout and field order', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        host.columns.set([{ accessorKey: 'price', header: 'Cost', meta: { rowHeader: true } }, columns[0]]);
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-cell-price')[0].getAttribute('scope')).toBe('row');
        expect(byTestId(fixture, 'nat-table-row')[0].textContent.replace(/\s/g, '')).toBe('0item-0');

        host.state.set({ columnVisibility: { price: false } });
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual([]);

        host.group.set('price');
        host.state.set({ columnVisibility: { price: true }, columnOrder: ['id', 'price'] });
        await fixture.whenStable();
        expect(byTestId(fixture, 'nat-table-sub-header-row')).toHaveLength(3);
        expect(byTestId(fixture, 'nat-table-row')[0].textContent.replace(/\s/g, '')).toBe('item-00');
      });
    });

    describe.each([false, true])('WHEN: the next row changes group with a projected editor=%s', (editor) => {
      it('THEN: it updates the group divider even when the preceding record is unchanged', async () => {
        const [first, middle, last] = host.rows();
        const marked = (): (string | undefined)[] =>
          byTestId(fixture, 'nat-table-row')
            .filter((row) => row.classList.contains('before-group'))
            .map((row) => row.dataset['rowId']);

        host.editor.set(editor);
        host.group.set('price');
        host.rows.set([first, { ...middle, price: first.price }, last]);
        await fixture.whenStable();
        expect(marked()).toStrictEqual([middle.id]);

        host.rows.set([first, { ...middle, price: last.price }, last]);
        await fixture.whenStable();
        expect(marked()).toStrictEqual([first.id]);

        host.group.set(undefined);
        await fixture.whenStable();
        expect(marked()).toStrictEqual([]);
      });
    });

    describe('WHEN: a projected editor appears and a neighboring record changes', () => {
      it('THEN: it preserves the focused input and draft and returns to plain text when removed', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        host.editor.set(true);
        await fixture.whenStable();

        const editor = byTestId(fixture, 'price-editor')[0] as HTMLInputElement;

        editor.focus();
        editor.value = 'draft';
        host.rows.update((rows) => rows.with(1, { ...rows[1], price: 88 }));
        await fixture.whenStable();

        expect(document.activeElement).toBe(editor);
        expect(editor.value).toBe('draft');
        expect((byTestId(fixture, 'price-editor')[1] as HTMLInputElement).value).toBe('88');

        host.editor.set(false);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['0', '88', '2']);
      });
    });

    describe('WHEN: a callback depends on external mutable state', () => {
      it('THEN: it keeps the renderer live across replacements of the data array', async () => {
        let factor = 1;

        host.columns.set([{ accessorKey: 'price', header: 'Cost', cell: (context): number => context.row.original.price * factor }]);
        await fixture.whenStable();
        factor = 5;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['0', '5', '10']);
      });
    });

    describe('WHEN: activation changes after skipping unchanged fixed text', () => {
      it('THEN: it applies the latest click policy to the price cell', async () => {
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        host.columns.set([columns[0], { ...columns[1], meta: { rowActivation: false } }]);
        await fixture.whenStable();
        byTestId(fixture, 'nat-table-cell-price')[0].click();
        expect(host.activated).toBeUndefined();

        host.columns.set(columns);
        await fixture.whenStable();
        byTestId(fixture, 'nat-table-cell-price')[0].click();
        expect(host.activated).toBe(host.rows()[0]);
      });
    });

    describe('WHEN: getters depend on a changing value without opting in', () => {
      it('THEN: it reads each getter once per new array even after an equal result', async () => {
        let current = 25;
        const getPrice = vi.fn(() => current);
        const rows = host.rows().map((row) => Object.defineProperty(row, 'price', { get: getPrice }));

        host.immutable.set(false);

        for (const price of [25, 25, 70, 0]) {
          current = price;
          getPrice.mockClear();
          host.rows.set([...rows]);
          await fixture.whenStable();

          expect(getPrice).toHaveBeenCalledTimes(rows.length);
          expect(prices(fixture)).toStrictEqual(rows.map(() => String(price)));
        }
      });
    });

    describe('WHEN: mutable records are published in a new array without opting in', () => {
      it('THEN: it reads the changed field even with the same object identity', async () => {
        host.immutable.set(false);
        await fixture.whenStable();
        host.rows()[0].price = 125;
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(prices(fixture)).toStrictEqual(['125', '1', '2']);
      });
    });
  });
});
