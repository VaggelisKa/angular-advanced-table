import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { FlexRenderDirective } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { Item } from '../test-helpers/plain-table-host.helper';
import { PlainTableHost, amountColumn, categoryColumn, idColumn } from '../test-helpers/plain-table-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableBodyCellLayout } from '../ui/table-layout.directive';
import { NatStaticContent } from './static-content.directive';

describe('FEATURE: Plain NatTable fields', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;

  const cells = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="nat-table-cell-${id}"]`);
  const text = (id: string): string[] => cells(id).map((cell) => cell.textContent.trim());
  const count = (type: Parameters<typeof By.directive>[0]): number => fixture.debugElement.queryAllNodes(By.directive(type)).length;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a table of exact primitive fields', () => {
    describe('WHEN: 500 rows of 12 visible fields render, change, move and unmount', () => {
      // Creating and walking 6,000 cells in jsdom took 6.7 s on CI. Only the
      // DOM and model work counts below are performance assertions.
      it('THEN: it updates only changed text without building cell lists, contexts or body outlets', { timeout: 20_000 }, async () => {
        const sample = host.renderer().table.getRowModel().rows[0];
        const cell = sample.getAllCells()[0];
        const reads = vi.spyOn(Object.getPrototypeOf(sample) as typeof sample, 'getValue');
        const lists = vi.spyOn(Object.getPrototypeOf(sample) as typeof sample, 'getAllCells');
        const contexts = vi.spyOn(Object.getPrototypeOf(cell) as typeof cell, 'getContext');
        const keys = Array.from({ length: 9 }, (_, i) => `extra${i}`);
        const fields = Object.fromEntries(keys.map((key, index) => [key, index]));

        host.columns.update((columns) => [...columns, ...keys.map((key) => ({ accessorKey: key, header: key, size: 132 }))]);
        host.items.set(Array.from({ length: 500 }, (_, i) => ({ id: String(i), amount: i, category: 'A', ...fields })));
        host.sizing.set('fixed');
        host.caption.set('Current stock');
        await fixture.whenStable();

        const rows = queryAll(fixture, '[data-testid="nat-table-row"]');
        const table = queryRequired<HTMLTableElement>(fixture, '[data-testid="nat-table-static"]');

        expect(rows).toHaveLength(500);
        expect(queryAll(fixture, '[data-testid^="nat-table-cell-"]')).toHaveLength(6000);
        expect(table.caption?.textContent.trim()).toBe('Current stock');
        expect(table.getAttribute('aria-labelledby')).toBe(table.caption?.id);
        expect(cells('id').every((header) => header.tagName === 'TH' && header.getAttribute('scope') === 'row')).toBe(true);
        expect(text('amount')[499]).toBe('499');
        // Text headers and plain cells need no FlexRender directive.
        expect(count(FlexRenderDirective)).toBe(0);
        expect(count(NatTableBodyCellLayout)).toBe(0);

        const writes: MutationRecord[] = [];
        const observer = new MutationObserver((batch) => writes.push(...batch));

        rows.forEach((row) => observer.observe(row, { subtree: true, childList: true, characterData: true }));
        const update = async (items: Item[], changes: number): Promise<void> => {
          reads.mockClear();
          writes.length = 0;
          host.items.set(items);
          await fixture.whenStable();
          expect(reads).toHaveBeenCalledTimes(items.length * host.columns().length);
          expect(writes).toHaveLength(changes);
          expect(writes.every((mutation) => mutation.type === 'characterData')).toBe(true);
          expect(text('amount')).toStrictEqual(items.map((item) => String(item.amount)));
        };

        const single = host.items().with(499, { ...host.items()[499], amount: -1 });

        await update(single, 1);
        expect(text('amount')[499]).toBe('-1');
        const patch = single.map((item, i) => (i % 10 === 0 ? { ...item, amount: i + 1 } : item));

        await update(patch, 50);
        await update(structuredClone(patch), 0);
        const replaced = patch.map((item, i) => ({ ...item, amount: i + 2 }));

        await update(replaced, 500);
        await update(replaced.toReversed(), 0);
        observer.disconnect();
        const moved = queryAll(fixture, '[data-testid="nat-table-row"]');

        expect(moved).toHaveLength(rows.length);
        expect(moved.every((row, i) => row === rows[rows.length - 1 - i])).toBe(true);
        expect(lists).not.toHaveBeenCalled();
        expect(contexts).not.toHaveBeenCalled();
        expect(host.surface().controller()).toBe(host.renderer());
        host.mounted.set(false);
        await fixture.whenStable();
        expect(host.surface().controller()).toBeNull();
        expect(rows.every((row) => !row.isConnected)).toBe(true);
      });
    });

    describe('WHEN: fixed text shares a column with a formatted object', () => {
      it('THEN: it clips only plain values and restores layout as constraints change', async () => {
        const longText = 'long text '.repeat(60);

        host.sizing.set('fixed');
        host.columns.set([idColumn, { ...amountColumn, size: 96 }, categoryColumn]);
        host.items.set([
          { id: 'one', amount: longText, category: 'A' },
          { id: 'two', amount: { toString: (): string => 'formatted' }, category: 'B' }
        ]);
        await fixture.whenStable();

        const [plain, object] = cells('amount');
        const isolated = (): boolean[] =>
          queryAll(fixture, '[data-testid="nat-table-row"]').map((row) => getComputedStyle(row).isolation === 'isolate');

        expect(isolated()).toStrictEqual([false, false]);
        expect(plain.classList.contains('is-plain')).toBe(true);
        expect(plain.style.width).toBe('');
        expect(plain.textContent.trim()).toBe(longText.trim());
        expect(object.classList.contains('is-plain')).toBe(false);
        expect(object.style.width).toBe('');
        expect(object.textContent.trim()).toBe('formatted');

        host.projected.set('amount');
        await fixture.whenStable();
        expect(isolated()).toStrictEqual([false, false]);
        expect(cells('amount')[0].classList.contains('is-plain')).toBe(false);
        expect(cells('amount')[0].style.width).toBe('');

        host.projected.set(undefined);
        host.state.set({ columnPinning: { start: ['amount'], end: [] } });
        await fixture.whenStable();
        expect(isolated()).toStrictEqual([false, false]);
        expect(cells('amount').map((cell) => cell.style.insetInlineStart)).toStrictEqual(['0px', '0px']);
        expect(cells('amount').map((cell) => cell.classList.contains('is-plain'))).toStrictEqual([true, false]);

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(isolated()).toStrictEqual([false, false]);
        expect(cells('amount')[0].classList.contains('is-plain')).toBe(true);

        host.sizing.set('fill');
        await fixture.whenStable();
        expect(isolated()).toStrictEqual([false, false]);
        expect(cells('amount').map((cell) => cell.classList.contains('is-plain'))).toStrictEqual([true, false]);
        expect(cells('amount').map((cell) => cell.style.width)).toStrictEqual(['96px', '96px']);
      });
    });

    describe('WHEN: values include falsy primitives, objects and nullish fields', () => {
      it('THEN: it uses the fallback renderer only for complex or missing values', async () => {
        const values = [0, false, '', 12n, { toString: (): string => 'formatted' }, null, undefined];

        host.items.set(values.map((amount, index) => ({ id: String(index), amount, category: 'A' })));
        await fixture.whenStable();

        expect(text('amount')).toStrictEqual(['0', 'false', '', '12', 'formatted', '', '']);
        expect([count(FlexRenderDirective), count(NatStaticContent)]).toStrictEqual([0, 3]);
      });
    });

    describe('WHEN: a getter also participates in sorting', () => {
      it('THEN: it shares the cached field value with the row model', async () => {
        const read = vi.fn(() => 4);

        host.items.set([
          {
            id: 'a',
            get amount(): number {
              return read();
            },
            category: 'A'
          },
          { id: 'b', amount: 2, category: 'A' }
        ]);
        await fixture.whenStable();
        host.state.set({ sorting: [{ id: 'amount', desc: false }] });
        await fixture.whenStable();

        expect(text('amount')).toStrictEqual(['2', '4']);
        expect(read).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('GIVEN: a mixture of plain and custom columns', () => {
    describe('WHEN: definitions and projected template targets change', () => {
      it('THEN: it follows current formatters, tones, nested accessors and projected templates', async () => {
        const prefix = signal('Total');
        const custom: ColumnDef<Item> = {
          ...amountColumn,
          meta: { cellTone: ({ row }) => (row.original.category === 'A' ? 'positive' : null) },
          cell: (info) => `${prefix()} ${info.getValue<number>()}`
        };

        host.items.set([{ id: 'one', amount: 2, category: 'A', details: { label: 'nested' } }]);
        host.columns.set([
          idColumn,
          custom,
          { accessorKey: 'details.label', header: 'Label' },
          { id: 'computed', accessorFn: (row): string => row.id.toUpperCase() }
        ]);
        await fixture.whenStable();

        expect(text('amount')).toStrictEqual(['Total 2']);
        expect(cells('amount')[0].dataset['tone']).toBe('positive');
        expect(text('details_label')).toStrictEqual(['nested']);
        expect(text('computed')).toStrictEqual(['ONE']);
        prefix.set('Sum');
        await fixture.whenStable();
        expect(text('amount')).toStrictEqual(['Sum 2']);

        host.projected.set('id');
        await fixture.whenStable();
        expect(text('id')).toStrictEqual(['one_id/0/one']);

        host.projected.set('amount');
        await fixture.whenStable();
        expect(text('id')).toStrictEqual(['one']);
        expect(text('amount')).toStrictEqual(['one_amount/0/2']);
        expect(cells('amount')[0].dataset['tone']).toBe('positive');

        host.projected.set(undefined);
        host.columns.set([idColumn, amountColumn]);
        await fixture.whenStable();
        expect(text('amount')).toStrictEqual(['2']);
        expect(cells('amount')[0].hasAttribute('data-tone')).toBe(false);
      });
    });

    describe('WHEN: a pinned renderer reads its cell through the row API', () => {
      it('THEN: it preserves cell identity without building any other context', async () => {
        const sample = host.renderer().table.getRowModel().rows[0].getAllCells()[0];
        const contexts = vi.spyOn(Object.getPrototypeOf(sample) as typeof sample, 'getContext');
        const custom: ColumnDef<Item> = {
          ...amountColumn,
          cell: ({ cell, row, column }) => (row.getAllCellsByColumnId()[column.id] === cell ? column.getIsPinned() : 'different')
        };

        host.columns.set([idColumn, custom, categoryColumn]);
        host.state.set({ columnPinning: { start: ['amount'], end: [] } });
        await fixture.whenStable();

        expect(text('amount')).toStrictEqual(['start']);
        expect(contexts).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: a plain column gains a tone and a missing value', () => {
      it('THEN: it uses the tone callback and the table fallback without formatting neighboring fields', async () => {
        host.renderer().table.setOptions((previous) => ({ ...previous, renderFallbackValue: 'Missing' }));
        host.items.set([{ id: 'one', amount: null, category: 'A' }]);
        host.columns.set([idColumn, { ...amountColumn, meta: { cellTone: (): 'warning' => 'warning' } }, categoryColumn]);
        await fixture.whenStable();

        expect(cells('amount')[0].dataset['tone']).toBe('warning');
        expect(text('amount')).toStrictEqual(['Missing']);
        expect([count(FlexRenderDirective), count(NatStaticContent)]).toStrictEqual([0, 1]);
      });
    });

    describe('WHEN: fixed columns have independent size or line constraints', () => {
      it('THEN: it applies each constraint and keeps aliased or custom content on the full renderer', async () => {
        host.sizing.set('fixed');
        host.columns.set([
          { ...idColumn, size: 96, minSize: 64 },
          { ...amountColumn, size: 80, maxSize: 140 },
          { ...categoryColumn, meta: { cellMaxLines: 1, cellHeight: 40 } },
          { accessorKey: 'category', id: 'alias', size: 100 },
          { accessorKey: 'amount', id: 'formatted', cell: 'formatted', size: 90 }
        ]);
        await fixture.whenStable();

        expect(cells('id')[0].style.minWidth).toBe('64px');
        expect(cells('amount')[0].style.maxWidth).toBe('140px');
        expect(cells('category')[0].style.getPropertyValue('--nat-table-cell-max-lines')).toBe('1');
        expect(cells('category')[0].style.height).toBe('40px');
        expect(text('alias')).toStrictEqual(['A']);
        expect(text('formatted')).toStrictEqual(['formatted']);
        expect(['alias', 'formatted'].map((id) => cells(id)[0].classList.contains('is-column-sized'))).toStrictEqual([true, false]);
        expect([cells('alias')[0].style.width, cells('formatted')[0].style.width]).toStrictEqual(['', '']);
        // Two custom cells, and two headers that use the default header function.
        expect([count(FlexRenderDirective), count(NatStaticContent)]).toStrictEqual([2, 2]);
      });
    });

    describe('WHEN: the table supplies a default formatter', () => {
      it('THEN: it respects the default formatter on plain fields', async () => {
        host.renderer().table.setOptions((previous) => ({
          ...previous,
          defaultColumn: { cell: (context): string => `=${context.getValue<number>()}` }
        }));
        host.columns.set([amountColumn]);
        await fixture.whenStable();

        expect(text('amount')).toStrictEqual(['=0']);
      });
    });
  });

  describe('GIVEN: grouped rows with selection and a projected cell', () => {
    describe.each(['ltr', 'rtl'] as const)('WHEN: sorting, pinning and filtering change in %s', (direction) => {
      it('THEN: it keeps visible order and selection tied to the record', async () => {
        host.direction.set(direction);
        host.items.set([
          { id: 'a', amount: 2, category: 'B' },
          { id: 'b', amount: 1, category: 'A' },
          { id: 'c', amount: 3, category: 'A' }
        ]);
        host.group.set('category');
        host.projected.set('category');
        host.state.set({
          rowSelection: { c: true },
          sorting: [{ id: 'amount', desc: true }],
          columnOrder: ['amount', 'id', 'category'],
          columnPinning: { start: ['category', 'amount'], end: ['id'] }
        });
        await fixture.whenStable();

        const table = queryRequired(fixture, '[data-testid="nat-table-static"]');
        const firstRow = queryRequired(fixture, '[data-testid="nat-table-row"]');

        expect(table.dir).toBe(direction);
        expect(table.getAttribute('aria-label')).toBe('Stock');
        expect(text('id')).toStrictEqual(['c', 'b', 'a']);
        expect(text('category')).toStrictEqual(['c_category/0/A', 'b_category/1/A', 'a_category/2/B']);
        expect(firstRow.dataset['selected']).toBe('true');
        expect(firstRow.firstElementChild).toBe(cells('category')[0]);
        expect(firstRow.lastElementChild).toBe(cells('id')[0]);
        expect(cells('category')[0].style.insetInlineStart).toBe('0px');
        expect(cells('id')[0].style.insetInlineEnd).toBe('0px');
        expect(queryAll(fixture, '[data-testid="nat-table-sub-header-row"]')).toHaveLength(2);

        host.state.update((state) => ({
          ...state,
          columnFilters: [{ id: 'category', value: 'A' }],
          columnPinning: { start: [], end: [] },
          columnVisibility: { category: false }
        }));
        await fixture.whenStable();

        expect(text('id')).toStrictEqual(['c', 'b']);
        expect(text('amount')).toStrictEqual(['3', '1']);
        expect(firstRow.firstElementChild).toBe(cells('amount')[0]);
        expect(cells('category')).toHaveLength(0);
        expect(queryAll(fixture, '[data-testid="nat-table-sub-header-row"]')).toHaveLength(1);
      });
    });
  });
});
