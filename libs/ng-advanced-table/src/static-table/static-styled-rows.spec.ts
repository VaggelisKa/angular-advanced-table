import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { ColumnDef } from '../common/table-features.type';
import type { Item } from '../test-helpers/plain-table-host.helper';
import { PlainTableHost, amountColumn, categoryColumn, idColumn } from '../test-helpers/plain-table-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatTableBodyCellLayout } from '../ui/table-layout.directive';

const items = (count: number): Item[] =>
  Array.from({ length: count }, (_, index) => ({ id: `item-${index}`, amount: index, category: index % 2 ? 'odd' : 'even' }));

const styleOf = (cell: HTMLElement): Record<string, string> =>
  Object.fromEntries(Array.from(cell.style, (name) => [name, cell.style.getPropertyValue(name)]));

/** One column for each way a cell can need its own style, next to one that needs none. */
const constrained: ColumnDef<Item>[] = [
  { ...idColumn, size: 96 },
  amountColumn,
  { ...categoryColumn, minSize: 64, maxSize: 180 },
  { accessorKey: 'tall', header: 'Tall', meta: { cellHeight: 40, cellMaxLines: 1 } },
  { accessorKey: 'free', header: 'Free', meta: { cellMaxLines: Infinity } },
  { accessorKey: 'locked', header: 'Locked', meta: { align: 'end', rowActivation: false } }
];

const constrainedItems = (count: number): Item[] =>
  items(count).map((item) => ({ ...item, tall: 'tall', free: 'free', locked: 'locked' }));

describe('FEATURE: Text rows with styled columns', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;

  const cells = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="nat-table-cell-${id}"]`);
  const allCells = (): HTMLElement[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]');
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const layouts = (): number => fixture.debugElement.queryAll(By.directive(NatTableBodyCellLayout)).length;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    host.items.set(items(3));
  });

  describe('GIVEN: default column widths', () => {
    describe('WHEN: no column sets a size', () => {
      it('THEN: it renders text without inline styles or layout directives and rewrites only changed text', async () => {
        await fixture.whenStable();

        const mounted = allCells();

        expect(mounted).toHaveLength(9);
        expect(mounted.every((cell) => !cell.hasAttribute('style'))).toBe(true);
        expect(layouts()).toBe(0);

        const writes: MutationRecord[] = [];
        const observer = new MutationObserver((batch) => writes.push(...batch));

        rows().forEach((row) => observer.observe(row, { attributes: true, characterData: true, childList: true, subtree: true }));
        host.items.update((current) => current.map((item, index) => (index === 1 ? { ...item, amount: 50 } : { ...item })));
        await fixture.whenStable();
        observer.disconnect();

        expect(writes.map(({ type }) => type)).toStrictEqual(['characterData']);
        expect(cells('amount').map((cell) => cell.textContent)).toStrictEqual(['0', '50', '2']);
      });
    });

    describe('WHEN: only some columns set a size, a bound, a height, a line limit or no activation', () => {
      it('THEN: it styles those columns and leaves the rest alone', async () => {
        host.columns.set(constrained);
        host.items.set(constrainedItems(2));
        await fixture.whenStable();

        expect(layouts()).toBe(0);

        for (const row of [0, 1]) {
          expect(styleOf(cells('id')[row])).toStrictEqual({ width: '96px', 'min-width': '96px', 'max-width': '96px' });
          expect(cells('amount')[row].hasAttribute('style')).toBe(false);
          expect(styleOf(cells('category')[row])).toStrictEqual({ 'min-width': '64px', 'max-width': '180px' });
          expect(styleOf(cells('tall')[row])).toStrictEqual({ '--nat-table-cell-max-lines': '1', height: '40px' });
          expect(styleOf(cells('free')[row])).toStrictEqual({});
          expect(cells('locked')[row].hasAttribute('style')).toBe(false);
          expect(allCells().map((cell) => cell.dataset['natRowActivation'])).toStrictEqual(
            [0, 1].flatMap(() => [undefined, undefined, undefined, undefined, undefined, 'false'])
          );
        }
      });
    });

    describe.each(['ltr', 'rtl'] as const)('WHEN: a value in one row needs the general renderer in %s', (direction) => {
      it('THEN: both rows get the same cell elements, classes and styles', async () => {
        const [text, other] = constrainedItems(2);

        host.direction.set(direction);
        host.columns.set(constrained);
        host.state.set({
          columnPinning: { start: ['id'], end: ['locked', 'tall'] },
          columnSizing: { category: 150, locked: 80, tall: 70 }
        });
        host.items.set([text, { ...other, amount: { toString: (): string => 'formatted' } }]);
        await fixture.whenStable();

        const [fast, general] = rows().map((row) => Array.from(row.querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]')));
        const describeCell = (cell: HTMLElement): unknown => ({
          tag: cell.tagName,
          column: cell.dataset['columnId'],
          scope: cell.getAttribute('scope'),
          activation: cell.dataset['natRowActivation'],
          // These two only pick how the cell clips its content.
          classes: [...cell.classList].filter((name) => name !== 'is-plain' && name !== 'rendered-cell').sort(),
          // The general renderer writes the default line limit inline, the text rows by class.
          style: { '--nat-table-cell-max-lines': cell.classList.contains('is-cell-clamped') ? '2' : undefined, ...styleOf(cell) }
        });

        expect(general[1].textContent.trim()).toBe('formatted');
        expect(fast.map(describeCell)).toStrictEqual(general.map(describeCell));
        expect(fast[0].style.insetInlineStart).toBe('0px');
        expect(fast.at(-1)?.style.insetInlineEnd).toBe('0px');
        expect(fast.at(-2)?.style.insetInlineEnd).toBe('70px');
      });
    });
  });

  describe('GIVEN: mounted text rows with one sized column', () => {
    beforeEach(async () => {
      host.columns.set([idColumn, { ...amountColumn, size: 90 }, categoryColumn]);
      await fixture.whenStable();
    });

    describe('WHEN: the sized column resizes and returns to its own width', () => {
      it('THEN: it rewrites the widths of that column on the same cells', async () => {
        const mounted = allCells();
        const writes: MutationRecord[] = [];
        const observer = new MutationObserver((batch) => writes.push(...batch));

        rows().forEach((row) => observer.observe(row, { attributes: true, characterData: true, childList: true, subtree: true }));

        for (const width of [140, 75, undefined]) {
          writes.length = 0;
          host.state.set({ columnSizing: width === undefined ? {} : { amount: width } });
          await fixture.whenStable();

          expect(allCells().every((cell, index) => cell === mounted[index])).toBe(true);
          expect(cells('amount').map(({ style }) => [style.width, style.minWidth, style.maxWidth])).toStrictEqual(
            Array.from({ length: 3 }, () => Array.from({ length: 3 }, () => `${width ?? 90}px`))
          );
          expect(writes.every(({ target }) => cells('amount').includes(target as HTMLElement))).toBe(true);
        }

        observer.disconnect();
      });
    });

    describe('WHEN: a column loses its size, pin and height one after the other', () => {
      it('THEN: it removes each obsolete style from the same cells and ends without any', async () => {
        const amount = (extra: Partial<ColumnDef<Item>>): ColumnDef<Item>[] => [
          idColumn,
          { ...amountColumn, ...extra } as ColumnDef<Item>,
          categoryColumn
        ];
        const mounted = allCells();
        const names = (): string[] => Object.keys(styleOf(cells('amount')[2])).sort();

        host.columns.set(amount({ size: 90, meta: { cellHeight: 30 } }));
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();
        expect(names()).toStrictEqual(['height', 'inset-inline-start', 'max-width', 'min-width', 'width']);

        host.columns.set(amount({ meta: { cellHeight: 30 } }));
        await fixture.whenStable();
        expect(names()).toStrictEqual(['height', 'inset-inline-start']);

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(names()).toStrictEqual(['height']);
        expect(cells('amount')[2].classList.contains('is-pinned-left')).toBe(false);

        host.columns.set(amount({}));
        await fixture.whenStable();
        expect(allCells().every((cell, index) => cell === mounted[index])).toBe(true);
        expect(allCells().every((cell) => Object.keys(styleOf(cell)).length === 0)).toBe(true);
      });
    });

    describe('WHEN: a data column is pinned in front of the row header and released', () => {
      it('THEN: it keeps the visible order, the row header and only the pinned styles', async () => {
        const mounted = rows();
        const row = (): unknown[] =>
          Array.from(mounted[1].querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]'), (cell) => [
            cell.dataset['columnId'],
            cell.getAttribute('scope'),
            cell.textContent
          ]);

        host.state.set({ columnPinning: { start: ['category'], end: [] } });
        await fixture.whenStable();
        expect(layouts()).toBe(0);
        expect(row()).toStrictEqual([
          ['category', null, 'odd'],
          ['id', 'row', 'item-1'],
          ['amount', null, '1']
        ]);
        expect(cells('category')[1].style.insetInlineStart).toBe('0px');
        expect(cells('id')[1].hasAttribute('style')).toBe(false);

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(rows().every((current, index) => current === mounted[index])).toBe(true);
        expect(row()).toStrictEqual([
          ['id', 'row', 'item-1'],
          ['amount', null, '1'],
          ['category', null, 'odd']
        ]);
        expect(cells('category')[1].hasAttribute('style')).toBe(false);
      });
    });

    describe('WHEN: values alternate between text and objects while columns move and hide', () => {
      it('THEN: it keeps each row, its order and its styles', async () => {
        const mounted = rows();
        const order = (): (string | undefined)[] =>
          Array.from(mounted[0].querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]'), (cell) => cell.dataset['columnId']);

        for (const amount of [null, 'text', { toString: (): string => 'object' }, 7]) {
          host.items.update((current) => current.with(0, { ...current[0], amount }));
          host.state.set({ columnOrder: ['id', 'category', 'amount'], columnVisibility: {} });
          await fixture.whenStable();
          expect(rows().every((row, index) => row === mounted[index])).toBe(true);
          expect(order()).toStrictEqual(['id', 'category', 'amount']);
          expect(cells('amount').map((cell) => cell.textContent.trim())).toStrictEqual([
            amount === null ? '' : String(amount),
            '1',
            '2'
          ]);
          expect(cells('amount').map((cell) => cell.style.width)).toStrictEqual(['90px', '90px', '90px']);

          host.state.set({ columnVisibility: { category: false } });
          await fixture.whenStable();
          expect(order()).toStrictEqual(['id', 'amount']);
          expect(cells('amount')[0].style.width).toBe('90px');
        }
      });
    });
  });

  describe('GIVEN: mounted text rows with fixed column widths', () => {
    const activation = (rowActivation?: boolean): ColumnDef<Item>[] => [
      idColumn,
      { ...amountColumn, meta: { ...amountColumn.meta, rowActivation } } as ColumnDef<Item>,
      categoryColumn
    ];
    const activations = (): (string | undefined)[] => cells('amount').map((cell) => cell.dataset['natRowActivation']);

    beforeEach(async () => {
      host.sizing.set('fixed');
      await fixture.whenStable();
    });

    describe('WHEN: columns are pinned and released', () => {
      it('THEN: it moves the pinned styles on the same cells and gives them to rows that arrive later', async () => {
        const mounted = allCells();

        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();
        expect(allCells().every((cell, index) => cell === mounted[index])).toBe(true);
        expect(cells('id').map(({ style }) => style.insetInlineStart)).toStrictEqual(['0px', '0px', '0px']);
        expect(cells('category').every((cell) => !cell.hasAttribute('style'))).toBe(true);

        host.items.update((current) => [...current, ...items(5).slice(3)]);
        await fixture.whenStable();
        expect(new Set(cells('amount').map((cell) => cell.getAttribute('style'))).size).toBe(1);
        expect(cells('amount')).toHaveLength(5);
        expect(cells('amount')[4].style.insetInlineStart).not.toBe('');

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(mounted.every((cell) => allCells().includes(cell))).toBe(true);
        expect(allCells().every((cell) => !cell.hasAttribute('style'))).toBe(true);
      });
    });

    describe('WHEN: a column has no line limit', () => {
      it('THEN: its cells need no styles, but those of a column with its own limit do', async () => {
        host.columns.set([
          idColumn,
          { ...amountColumn, meta: { cellMaxLines: Infinity } } as ColumnDef<Item>,
          { ...categoryColumn, meta: { cellMaxLines: 3 } } as ColumnDef<Item>
        ]);
        await fixture.whenStable();

        expect(cells('amount').every((cell) => !cell.hasAttribute('style'))).toBe(true);
        expect(cells('amount').every((cell) => cell.classList.contains('is-cell-clamped'))).toBe(false);
        expect(cells('category').map((cell) => styleOf(cell)['--nat-table-cell-max-lines'])).toStrictEqual(['3', '3', '3']);
      });
    });

    describe.each([
      ['text', 1],
      ['a formatted object', { toString: (): string => '1' }]
    ])('WHEN: a column with %s opts out of row activation and back in', (_kind, amount) => {
      it('THEN: it marks the same cells and clears them again', async () => {
        host.items.update((current) => current.with(0, { ...current[0], amount }));
        await fixture.whenStable();

        const mounted = allCells();

        host.columns.set(activation(false));
        await fixture.whenStable();
        expect(activations()).toStrictEqual(['false', 'false', 'false']);

        host.columns.set(activation());
        await fixture.whenStable();
        expect(activations()).toStrictEqual([undefined, undefined, undefined]);
        expect(allCells().every((cell, index) => cell === mounted[index])).toBe(true);
      });
    });

    describe('WHEN: a column forces its height with !important', () => {
      it('THEN: text cells and general cells keep the height and its priority', async () => {
        host.columns.set([idColumn, { ...amountColumn, meta: { cellHeight: '40px !important' } } as ColumnDef<Item>, categoryColumn]);
        host.items.update((current) => current.with(0, { ...current[0], amount: { toString: (): string => 'formatted' } }));
        await fixture.whenStable();

        expect(cells('amount').map(({ style }) => [style.height, style.getPropertyPriority('height')])).toStrictEqual(
          Array.from({ length: 3 }, () => ['40px', 'important'])
        );
      });
    });

    describe('WHEN: a pinned column becomes the row header', () => {
      it('THEN: the new header cells get the pinned styles too', async () => {
        host.state.set({ columnPinning: { start: ['amount'], end: [] } });
        await fixture.whenStable();

        const styles = cells('amount').map(styleOf);

        host.columns.set([
          { ...idColumn, meta: { ...idColumn.meta, rowHeader: false } } as ColumnDef<Item>,
          { ...amountColumn, meta: { ...amountColumn.meta, rowHeader: true } } as ColumnDef<Item>,
          categoryColumn
        ]);
        await fixture.whenStable();
        expect(cells('amount').map(({ tagName }) => tagName)).toStrictEqual(['TH', 'TH', 'TH']);
        expect(cells('amount').map(styleOf)).toStrictEqual(styles);
        expect(cells('id').map(({ tagName }) => tagName)).toStrictEqual(['TD', 'TD', 'TD']);
      });
    });
  });
});
