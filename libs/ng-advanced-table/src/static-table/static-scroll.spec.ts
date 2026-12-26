import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { PlainTableHost } from '../test-helpers/plain-table-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe('FEATURE: Scroll position when rows move or columns change', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;
  let reset: boolean;
  let anchoring: boolean;
  let apple: boolean;

  const hidden = (): boolean => queryAll(fixture, '[data-testid="nat-table-cell-category"]').length === 0;

  const firstRow = (): string => queryRequired(fixture, '[data-testid="nat-table-cell-id"]').textContent.trim();

  /** Plays WebKit, which moves a scrolled element to the start when a column goes away or the first row moves. */
  const scrolled = (element: HTMLElement, left: number, top: number): ReturnType<typeof vi.fn> => {
    const scrollTo = vi.fn();
    const moved = (): boolean => reset && (hidden() || firstRow() !== 'one');

    Object.defineProperties(element, {
      scrollLeft: { configurable: true, get: () => (moved() ? 0 : left) },
      scrollTop: { configurable: true, get: () => (moved() ? 0 : top) },
      scrollTo: { configurable: true, value: scrollTo }
    });

    return scrollTo;
  };

  const region = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-static-region"]');

  /** Places an element 40 pixels high, before and after the column goes away. */
  const placed = (element: HTMLElement, before: number, after: number): void => {
    vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, hidden() ? after : before, 100, 40));
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    reset = true;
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
        host.items.set([
          { id: 'one', amount: 1, category: 'A' },
          { id: 'two', amount: 2, category: 'A' }
        ]);
        await fixture.whenStable();

        const inner = scrolled(region(), 0, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        host.state.set({ sorting: [{ id: 'amount', desc: true }] });
        await fixture.whenStable();

        expect(firstRow()).toBe('two');
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
        expect(outer.mock.calls).toStrictEqual([[{ left: 0, top: 900, behavior: 'instant' }]]);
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
        kind: 'keeps what follows the table in place',
        table: [-500, -500],
        row: [-10, 110],
        next: ['one', 'two'],
        expected: { left: -30 }
      },
      {
        kind: 'moves what follows the table away',
        table: [-500, -900],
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

    describe('WHEN: only the values of a record change', () => {
      it('THEN: it never reads the position, which could force a layout', async () => {
        const read = vi.fn(() => 120);

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: read });
        host.items.set([{ id: 'one', amount: null, category: 'B' }]);
        await fixture.whenStable();

        expect(queryRequired(fixture, '[data-testid="nat-table-cell-category"]').textContent.trim()).toBe('B');
        expect(read).not.toHaveBeenCalled();
      });
    });
  });
});
