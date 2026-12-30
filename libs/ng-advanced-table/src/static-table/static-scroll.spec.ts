import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { PlainTableHost, amountColumn, idColumn } from '../test-helpers/plain-table-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe('FEATURE: Scroll position when cells are moved or replaced', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;
  let reset: boolean;
  let lost: () => boolean;
  let anchoring: boolean;
  let apple: boolean;

  /** Plays WebKit, which moves a scrolled element to the start when it moves or replaces many cells. */
  const scrolled = (element: HTMLElement, left: number, top: number): ReturnType<typeof vi.fn> => {
    const scrollTo = vi.fn();
    const moved = (): boolean => reset && lost();

    Object.defineProperties(element, {
      scrollLeft: { configurable: true, get: (): number => (moved() ? 0 : left) },
      scrollTop: { configurable: true, get: (): number => (moved() ? 0 : top) },
      scrollTo: { configurable: true, value: scrollTo }
    });

    return scrollTo;
  };

  const region = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-static-region"]');

  /** 40 pixels high, before and after the browser loses the position. */
  const placed = (element: HTMLElement, before: number, after: number): void => {
    vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, lost() ? after : before, 100, 40));
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    reset = true;
    lost = (): boolean => queryAll(fixture, '[data-testid="nat-table-cell-category"]').length === 0;
    anchoring = false;
    apple = false;
    vi.stubGlobal('CSS', {
      supports: (property: string, value: string) =>
        (property === 'overflow-anchor' && anchoring) || (property === 'font' && value === '-apple-system-body' && apple)
    });
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  describe.each(['fill', 'fixed'] as const)('GIVEN: %s widths, a scrolled region and a scrolled page around it', (sizing) => {
    beforeEach(async () => {
      host.sizing.set(sizing);
      await fixture.whenStable();
    });

    describe('WHEN: hiding a column moves both to the start', () => {
      it('THEN: it returns each to its own position without an animation', async () => {
        const inner = scrolled(region(), -30, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ left: -30, top: 120, behavior: 'instant' }]]);
        expect(outer.mock.calls).toStrictEqual([[{ left: 0, top: 900, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: a sort moves the rows and both go to the start', () => {
      it('THEN: it returns each to its own position', async () => {
        const firstRow = (): string => queryRequired(fixture, '[data-testid="nat-table-cell-id"]').textContent.trim();

        host.items.set([
          { id: 'one', amount: 1, category: 'A' },
          { id: 'two', amount: 2, category: 'A' }
        ]);
        await fixture.whenStable();
        lost = (): boolean => firstRow() === 'two';

        const inner = scrolled(region(), 0, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        host.state.set({ sorting: [{ id: 'amount', desc: true }] });
        await fixture.whenStable();

        expect(firstRow()).toBe('two');
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
        expect(outer.mock.calls).toStrictEqual([[{ left: 0, top: 900, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: the last row goes away and the region goes to the start', () => {
      it('THEN: it returns to its position', async () => {
        const rows = (): number => queryAll(fixture, '[data-testid="nat-table-row"]').length;
        const items = ['one', 'two'].map((id) => ({ id, amount: 1, category: 'A' }));

        host.items.set(items);
        await fixture.whenStable();
        lost = (): boolean => rows() === 1;

        const inner = scrolled(region(), 0, 120);

        host.items.set(items.slice(0, 1));
        await fixture.whenStable();

        expect(rows()).toBe(1);
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: the browser keeps the position', () => {
      it('THEN: it does not scroll', async () => {
        const inner = scrolled(region(), 0, 120);

        reset = false;
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-cell-category"]')).toHaveLength(0);
        expect(inner).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: the browser anchors the visible content by moving the offset itself', () => {
      it('THEN: it leaves the offset alone', async () => {
        const inner = scrolled(region(), 0, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        anchoring = true;
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(inner).not.toHaveBeenCalled();
        expect(outer).not.toHaveBeenCalled();
      });
    });

    describe.each([
      {
        kind: 'moves the first visible row away',
        table: [0, 0],
        row: [-10, 110],
        next: ['one', 'two'],
        expected: { left: -30, top: 120 }
      },
      { kind: 'replaces the first visible row', table: [0, 0], row: [-10, 20], next: ['three'], expected: { left: -30, top: 120 } },
      { kind: 'keeps the first visible row in place', table: [0, 0], row: [-10, 20], next: ['one', 'two'], expected: { left: -30 } },
      {
        kind: 'keeps what follows the table close to its place',
        table: [-500, -420],
        row: [-10, 110],
        next: ['one', 'two'],
        expected: { left: -30 }
      },
      {
        kind: 'moves what follows the table away',
        table: [-500, -620],
        row: [-10, 110],
        next: ['one', 'two'],
        expected: { left: -30, top: 120 }
      }
    ])('WHEN: Safari 27, which anchors the content, $kind', ({ table, row, next, expected }) => {
      it('THEN: it only returns the offsets that were lost', async () => {
        const items = (ids: string[]): void => host.items.set(ids.map((id) => ({ id, amount: 1, category: 'A' })));

        items(['one', 'two']);
        await fixture.whenStable();

        const inner = scrolled(region(), -30, 120);
        const [above, visible] = queryAll(fixture, '[data-testid="nat-table-row"]');

        anchoring = true;
        apple = true;
        placed(region(), table[0], table[1]);
        placed(above, -50, -50);
        placed(visible, row[0], row[1]);
        items(next);
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ ...expected, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: a column gets other markup for its cells', () => {
      it('THEN: it records the position before the table changes', async () => {
        const table = queryRequired(fixture, '[data-testid="nat-table-static"]');
        const before = table.outerHTML;
        const seen: string[] = [];

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => (seen.push(table.outerHTML), 120) });
        host.projected.set('amount');
        // This changes the class of the table element itself.
        host.sizing.set(sizing === 'fill' ? 'fixed' : 'fill');
        await fixture.whenStable();

        expect(seen[0]).toBe(before);
        expect(seen.at(-1)).toBe(table.outerHTML);
        expect(seen.at(-1)).not.toBe(before);
      });
    });

    describe('WHEN: a row changes to general cells and back to text', () => {
      const text = { id: 'one', amount: 0, category: 'A' };
      const general = { ...text, amount: { label: 'zero' } };

      /** Returns the calls that put the position back. */
      const replace = async (scrollTop: number, change: () => void): Promise<unknown[][]> => {
        const cell = queryRequired(fixture, '[data-testid="nat-table-cell-amount"]');

        lost = (): boolean => !cell.isConnected;

        const scrollTo = scrolled(region(), 0, scrollTop);

        change();
        await fixture.whenStable();
        expect(cell.isConnected).toBe(false);

        return scrollTo.mock.calls;
      };

      it('THEN: it returns to its position after each update', async () => {
        expect(await replace(120, () => host.items.set([general]))).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
        expect(await replace(240, () => host.items.set([text]))).toStrictEqual([[{ left: 0, top: 240, behavior: 'instant' }]]);
      });

      it('THEN: it records the position before any row changes', async () => {
        const table = queryRequired(fixture, '[data-testid="nat-table-static"]');
        const seen: string[] = [];

        host.items.set([text, { ...text, id: 'two' }]);
        await fixture.whenStable();

        const before = table.outerHTML;

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => (seen.push(table.outerHTML), 120) });
        // The first row only changes its text, and the last one is new.
        host.items.set([
          { ...text, category: 'B' },
          { ...general, id: 'two' },
          { ...text, id: 'three' }
        ]);
        await fixture.whenStable();

        expect(seen[0]).toBe(before);
        expect(seen.at(-1)).toBe(table.outerHTML);
        expect(seen.at(-1)).not.toBe(before);
      });

      it('THEN: it does the same when a signal in a callback changes the row', async () => {
        const amount = signal<unknown>('0');

        host.columns.set([idColumn, { ...amountColumn, cell: (): unknown => amount() }]);
        await fixture.whenStable();

        expect(await replace(120, () => amount.set({ label: 'zero' }))).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });

      it('THEN: it leaves the offset to a browser with scroll anchoring', async () => {
        anchoring = true;

        expect(await replace(120, () => host.items.set([general]))).toStrictEqual([]);
      });
    });

    describe('WHEN: the data changes and every row keeps its cells', () => {
      const publish = async (): Promise<void> => {
        host.items.set([
          { id: 'one', amount: 1, category: 'B' },
          { id: 'two', amount: 2, category: 'A' }
        ]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-row"]')).toHaveLength(2);
      };

      it('THEN: it keeps an offset that the app changed', async () => {
        lost = (): boolean => queryAll(fixture, '[data-testid="nat-table-row"]').length === 2;

        const inner = scrolled(region(), 0, 120);

        await publish();

        expect(region().scrollTop).toBe(0);
        expect(inner).not.toHaveBeenCalled();
      });

      it.each(['a browser with scroll anchoring', 'a table that always shows general cells'])(
        'THEN: it never reads the position in %s, which could force a layout',
        async (where) => {
          if (where.startsWith('a table')) host.projected.set('amount');
          else anchoring = true;

          await fixture.whenStable();

          const read = vi.fn(() => 120);

          Object.defineProperty(region(), 'scrollTop', { configurable: true, get: read });
          await publish();

          expect(read).not.toHaveBeenCalled();
        }
      );
    });

    describe('WHEN: a cell stops showing text in a table that always shows general cells', () => {
      it('THEN: it never reads the position, which could force a layout', async () => {
        host.projected.set('category');
        await fixture.whenStable();

        const cell = queryRequired(fixture, '[data-testid="nat-table-cell-amount"]');
        const read = vi.fn(() => 120);

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: read });
        host.items.set([{ id: 'one', amount: { label: 'zero' }, category: 'A' }]);
        await fixture.whenStable();

        expect(cell.isConnected).toBe(false);
        expect(read).not.toHaveBeenCalled();
      });
    });
  });
});
