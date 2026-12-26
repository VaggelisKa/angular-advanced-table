import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

type Item = { id: string; rank: number };

const items = (...ids: string[]): Item[] => ids.map((id, rank) => ({ id, rank }));

@Component({
  selector: 'test-grid-scroll',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      <nat-grid [columns]="columns()" [data]="items()" accessibleName="Items" />
    </nat-table-surface>
  `
})
class GridScrollHost {
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly items = signal(items('a', 'b'));
  public readonly columns = signal<ColumnDef<Item>[]>([
    { id: 'code', accessorKey: 'id', header: 'Code' },
    { id: 'rank', accessorKey: 'rank', header: 'Rank' }
  ]);
}

describe('FEATURE: Scroll position of a grid when its rows or columns change', () => {
  let fixture: ComponentFixture<GridScrollHost>;
  let host: GridScrollHost;
  let anchoring: boolean;
  let apple: boolean;

  /** Plays WebKit, which moves a scrolled element to the start once the first cell moves or goes away. */
  const scrolled = (element: HTMLElement, left: number, top: number): ReturnType<typeof vi.fn> => {
    const cell = queryRequired(fixture, '[data-testid="nat-table-cell-code"]');
    const row = cell.closest('tr');
    const kept = (): boolean => cell.isConnected && row?.previousElementSibling === null;
    const scrollTo = vi.fn();

    Object.defineProperties(element, {
      scrollLeft: { configurable: true, get: () => (kept() ? left : 0) },
      scrollTop: { configurable: true, get: () => (kept() ? top : 0) },
      scrollTo: { configurable: true, value: scrollTo }
    });

    return scrollTo;
  };

  const region = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-region"]');

  /** Lays out the region from 0 to 400, and rows of 40 pixels from 10 pixels above it. `shift` moves the rows. */
  const layOut = (shift: () => number): void => {
    region().getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 100, 400);

    for (const [index, row] of queryAll(fixture, '[data-testid="nat-table-row"]').entries()) {
      row.getBoundingClientRect = (): DOMRect => new DOMRect(0, index * 40 - 10 + shift(), 100, 40);
    }
  };

  const replaceColumns = async (): Promise<void> => {
    host.columns.set([
      { id: 'name', accessorKey: 'id', header: 'Name' },
      { id: 'order', accessorKey: 'rank', header: 'Order' }
    ]);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(GridScrollHost);
    host = fixture.componentInstance;
    document.body.append(fixture.nativeElement as HTMLElement);
    anchoring = false;
    apple = false;
    vi.stubGlobal('CSS', {
      supports: (property: string, value: string) =>
        (property === 'overflow-anchor' && anchoring) || (property === 'font' && value === '-apple-system-body' && apple)
    });
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  describe('GIVEN: a scrolled region and a scrolled page around it', () => {
    describe('WHEN: all columns are replaced and both move to the start', () => {
      it('THEN: it returns each to its own position without an animation', async () => {
        const inner = scrolled(region(), -30, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        await replaceColumns();

        expect(inner.mock.calls).toStrictEqual([[{ left: -30, top: 120, behavior: 'instant' }]]);
        expect(outer.mock.calls).toStrictEqual([[{ left: 0, top: 900, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: the browser anchors the visible content by moving the offset itself', () => {
      it('THEN: it leaves the offset alone', async () => {
        const inner = scrolled(region(), 0, 120);

        anchoring = true;
        await replaceColumns();

        expect(inner).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: all columns are replaced and the region only goes to the start after the first check', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);
        const kept = [120, 120, 120];

        // Before the change, in the first check, and once the new cells have their attributes.
        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => kept.pop() ?? 0 });
        await replaceColumns();

        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: new columns with the same ids fill the cells another way and the region goes to the start', () => {
      it('THEN: it returns to its position', async () => {
        const cell = queryRequired(fixture, '[data-testid="nat-table-cell-code"]');
        const inner = scrolled(region(), 0, 120);

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => (cell.textContent.trim() === 'a' ? 120 : 0) });
        host.columns.set([
          { id: 'code', accessorKey: 'id', header: 'Code', cell: ({ row }): string => `Item ${row.original.id}` },
          { id: 'rank', accessorKey: 'rank', header: 'Rank' }
        ]);
        await fixture.whenStable();

        expect(cell.isConnected).toBe(true);
        expect(cell.textContent.trim()).toBe('Item a');
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: only the width of a column changes', () => {
      it('THEN: it never reads the position, which could force a layout', async () => {
        const read = vi.fn(() => 120);

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: read });
        host.state.set({ columnSizing: { code: 321 } });
        await fixture.whenStable();

        expect(region().innerHTML).toContain('321px');
        expect(read).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: sorting moves every row and the region goes to the start', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);

        host.state.set({ sorting: [{ id: 'rank', desc: true }] });
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-cell-code"]').map((cell) => cell.textContent.trim())).toStrictEqual([
          'b',
          'a'
        ]);
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: all rows are replaced', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);

        host.items.set(items('c', 'd'));
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: the browser keeps the position during a data update', () => {
      it('THEN: it does not scroll', async () => {
        const inner = scrolled(region(), 0, 120);

        host.items.set([...items('a', 'b'), { id: 'c', rank: 9 }]);
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-row"]')).toHaveLength(3);
        expect(inner).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: Safari 27, which anchors the content, still loses the position in a sort', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);

        anchoring = true;
        apple = true;
        layOut(() => 120 - region().scrollTop);
        host.state.set({ sorting: [{ id: 'rank', desc: true }] });
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: Safari 27 follows the visible row to the other end of the table in a sort', () => {
      it('THEN: it returns to its position', async () => {
        host.items.set(items('a', 'b', 'c'));
        await fixture.whenStable();

        const inner = scrolled(region(), 0, 120);

        anchoring = true;
        apple = true;
        layOut(() => 0);
        host.state.set({ sorting: [{ id: 'rank', desc: true }] });
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: Safari 27 scrolls a little although nothing moved in the table', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);
        const shift = (): number => (120 - region().scrollTop) / 12;

        anchoring = true;
        apple = true;
        layOut(shift);
        queryRequired(fixture, 'table').getBoundingClientRect = (): DOMRect => new DOMRect(0, shift() - 10, 100, 80);
        await replaceColumns();

        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: Safari 27 moves the offset to keep the visible row in place below a new one', () => {
      it('THEN: it leaves the offset alone', async () => {
        const inner = scrolled(region(), 0, 120);

        anchoring = true;
        apple = true;
        layOut(() => 0);
        host.items.set(items('c', 'd', 'a', 'b'));
        await fixture.whenStable();

        expect(region().scrollTop).toBe(0);
        expect(inner).not.toHaveBeenCalled();
      });
    });
  });
});
