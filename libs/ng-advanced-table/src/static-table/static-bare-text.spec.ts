import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { Item } from '../test-helpers/plain-table-host.helper';
import { PlainTableHost, amountColumn, categoryColumn, idColumn } from '../test-helpers/plain-table-host.helper';
import { Emitter } from '../test-helpers/static-content-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

const items: Item[] = [
  { id: 'one', amount: 1, category: 'A' },
  { id: 'two', amount: 2, category: 'B' }
];

const unlimited = (column: ColumnDef<Item>): ColumnDef<Item> => ({ ...column, meta: { ...column.meta, cellMaxLines: Infinity } });

const columns = [idColumn, amountColumn, categoryColumn].map(unlimited);

describe.each(['fill', 'fixed'] as const)('FEATURE: Text rows without a line limit, with %s widths', (sizing) => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;

  const cells = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="nat-table-cell-${id}"]`);
  const allCells = (): HTMLElement[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]');
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  /** Whether each cell of a row has an element around its text. */
  const wrapped = (row: number): boolean[] => Array.from(rows()[row].children, (cell) => cell.childElementCount > 0);
  const texts = (): string[][] => rows().map((row) => Array.from(row.children, (cell) => cell.textContent));

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    host.sizing.set(sizing);
    host.items.set(items);
    host.columns.set(columns);
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  describe('GIVEN: a table where no column has a line limit', () => {
    describe('WHEN: it renders, edits a value and resizes a column', () => {
      it('THEN: it puts the bare text in cells that stay and only writes what changed', async () => {
        const mounted = allCells();

        expect(allCells().every((cell) => cell.childElementCount === 0)).toBe(true);
        expect(texts()).toStrictEqual([
          ['one', '1', 'A'],
          ['two', '2', 'B']
        ]);
        expect(cells('id')[0].tagName).toBe('TH');
        expect(cells('id')[0].getAttribute('scope')).toBe('row');
        expect(getComputedStyle(cells('amount')[0]).overflowWrap).toBe('break-word');

        const writes: MutationRecord[] = [];
        const observer = new MutationObserver((batch) => writes.push(...batch));

        rows().forEach((row) => observer.observe(row, { attributes: true, characterData: true, childList: true, subtree: true }));
        host.items.update(([first, second]) => [{ ...first }, { ...second, amount: 5 }]);
        await fixture.whenStable();
        observer.disconnect();

        expect(writes.map(({ type }) => type)).toStrictEqual(['characterData']);
        expect(texts()[1]).toStrictEqual(['two', '5', 'B']);

        host.columns.set([columns[0], { ...columns[1], size: 80 } as ColumnDef<Item>, columns[2]]);
        await fixture.whenStable();
        host.state.set({ columnSizing: { amount: 120 } });
        await fixture.whenStable();

        expect(allCells().every((cell, index) => cell === mounted[index])).toBe(true);
      });
    });

    describe('WHEN: a data column with a height and no activation is pinned in front of the row header', () => {
      it('THEN: it keeps the order, attributes and styles without a wrapper', async () => {
        host.columns.set([
          columns[0],
          columns[1],
          { ...columns[2], meta: { cellHeight: 40, cellMaxLines: Infinity, rowActivation: false } } as ColumnDef<Item>
        ]);
        host.state.set({ columnPinning: { start: ['category'], end: [] } });
        await fixture.whenStable();

        const [cell] = cells('category');

        expect(texts()[0]).toStrictEqual(['A', 'one', '1']);
        expect(wrapped(0)).toStrictEqual([false, false, false]);
        expect(cell.style.insetInlineStart).toBe('0px');
        expect(cell.style.height).toBe('40px');
        expect(cell.dataset['natRowActivation']).toBe('false');
      });
    });

    describe('WHEN: a value in one row stops being text and returns', () => {
      it('THEN: only that row uses the general cells meanwhile', async () => {
        const mounted = rows();

        for (const [amount, text] of [
          [null, ''],
          [{ toString: (): string => 'object' }, 'object']
        ] as const) {
          host.items.set([items[0], { ...items[1], amount }]);
          await fixture.whenStable();
          expect(wrapped(0)).toStrictEqual([false, false, false]);
          expect(wrapped(1)).toStrictEqual([true, true, true]);
          expect(texts()[1].map((value) => value.trim())).toStrictEqual(['two', text, 'B']);
          expect(cells('amount')[1].classList.contains('is-cell-clamped')).toBe(false);

          host.items.set(items);
          await fixture.whenStable();
          expect(wrapped(1)).toStrictEqual([false, false, false]);
          expect(texts()[1]).toStrictEqual(['two', '2', 'B']);
          expect(rows().every((row, index) => row === mounted[index])).toBe(true);
        }
      });
    });

    describe('WHEN: a callback that returns text reads a signal, which later makes one row show a component', () => {
      it('THEN: it updates the bare text and wraps only the row with the component', async () => {
        const unit = signal('kg');
        const custom = signal(false);

        host.columns.set([
          columns[0],
          unlimited({
            ...amountColumn,
            cell: ({ row }) =>
              custom() && row.id === 'two'
                ? flexRenderComponent(Emitter, { inputs: { id: 'two' } })
                : `${String(row.original.amount)} ${unit()}`
          } as ColumnDef<Item>)
        ]);
        await fixture.whenStable();
        expect(texts()).toStrictEqual([
          ['one', '1 kg'],
          ['two', '2 kg']
        ]);

        unit.set('lb');
        await fixture.whenStable();
        expect(texts().map((row) => row[1])).toStrictEqual(['1 lb', '2 lb']);
        expect([wrapped(0), wrapped(1)]).toStrictEqual([
          [false, false],
          [false, false]
        ]);

        custom.set(true);
        await fixture.whenStable();
        expect(texts()[1][1].trim()).toBe('pick');
        expect([wrapped(0), wrapped(1)]).toStrictEqual([
          [false, false],
          [true, true]
        ]);

        custom.set(false);
        host.items.update((current) => [...current]);
        await fixture.whenStable();
        expect(texts()[1]).toStrictEqual(['two', '2 lb']);
        expect(wrapped(1)).toStrictEqual([false, false]);
      });
    });
  });

  describe('GIVEN: a table where one column keeps its line limit', () => {
    beforeEach(async () => {
      host.columns.set([columns[0], columns[1], categoryColumn]);
      await fixture.whenStable();
    });

    describe('WHEN: that column hides and shows again', () => {
      it('THEN: every cell keeps its wrapper and stays in place', async () => {
        const mounted = [...cells('id'), ...cells('amount')];

        for (const category of [true, false, true]) {
          host.state.set({ columnVisibility: { category } });
          await fixture.whenStable();
          expect(allCells().every((cell) => cell.childElementCount === 1)).toBe(true);
          expect([...cells('id'), ...cells('amount')].every((cell, index) => cell === mounted[index])).toBe(true);
        }
      });
    });

    describe('WHEN: it is hidden and its definition reads the limit from a signal', () => {
      it('THEN: the visible cells follow that signal', async () => {
        const limit = signal(2);

        host.columns.set([
          columns[0],
          columns[1],
          {
            ...categoryColumn,
            meta: {
              get cellMaxLines(): number {
                return limit();
              }
            }
          }
        ]);
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();
        expect(wrapped(0)).toStrictEqual([true, true]);

        limit.set(Infinity);
        await fixture.whenStable();
        expect(wrapped(0)).toStrictEqual([false, false]);
        expect(texts()[0]).toStrictEqual(['one', '1']);
      });
    });

    describe('WHEN: it gives up the limit and takes it back', () => {
      it('THEN: it changes the cells and records the scroll position first', async () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-static-region"]');
        const seen: boolean[] = [];

        // Plays WebKit, where the table has to keep the scroll position itself.
        vi.stubGlobal('CSS', { supports: () => false });
        Object.defineProperty(region, 'scrollTop', { configurable: true, get: () => (seen.push(wrapped(0)[0]), 120) });

        host.columns.set(columns);
        await fixture.whenStable();
        expect(wrapped(0)).toStrictEqual([false, false, false]);
        expect(seen[0]).toBe(true);

        seen.length = 0;
        host.columns.set([columns[0], columns[1], categoryColumn]);
        await fixture.whenStable();
        expect(wrapped(0)).toStrictEqual([true, true, true]);
        expect(seen[0]).toBe(false);
      });
    });
  });
});
