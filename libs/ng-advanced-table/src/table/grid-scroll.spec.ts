import { ChangeDetectorRef, Component, afterNextRender, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import type { NatTableDataStatus } from '../common/table-status.type';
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
      <nat-grid [columns]="columns()" [data]="items()" [dataStatus]="dataStatus()" accessibleName="Items" />
    </nat-table-surface>
  `
})
class GridScrollHost {
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly items = signal(items('a', 'b'));
  public readonly dataStatus = signal<NatTableDataStatus>('success');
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

  /**
   * Lays out the region from 0 to 400, and rows from 10 pixels above it. The first is 40 pixels
   * high, the others are `height`. `shift` moves the rows.
   */
  const layOut = (shift: () => number, height = 40): void => {
    region().getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 100, 400);

    for (const [index, row] of queryAll(fixture, '[data-testid="nat-table-row"]').entries()) {
      const rect = index === 0 ? [-10, 40] : [30 + (index - 1) * height, height];

      row.getBoundingClientRect = (): DOMRect => new DOMRect(0, rect[0] + shift(), 100, rect[1]);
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

      it('THEN: a detached view does it at once, and not after the user scrolled on', async () => {
        const inner = scrolled(region(), 0, 120);
        const kept = [120, 120, 120];
        const changes = fixture.componentRef.injector.get(ChangeDetectorRef);

        changes.detach();
        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => kept.pop() ?? 0 });
        host.columns.set([{ id: 'name', accessorKey: 'id', header: 'Name' }]);
        changes.detectChanges();
        await fixture.whenStable();
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);

        changes.detectChanges();
        await fixture.whenStable();
        expect(inner).toHaveBeenCalledTimes(1);
      });
    });

    describe('WHEN: all rows are replaced and the app scrolls to the start right after', () => {
      it('THEN: it leaves the region there', async () => {
        const inner = scrolled(region(), 0, 120);
        let top = 120;

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => top });
        host.items.set(items('c', 'd'));
        afterNextRender({ read: () => (top = 0) }, { injector: fixture.componentRef.injector });
        await fixture.whenStable();

        expect(top).toBe(0);
        expect(inner).not.toHaveBeenCalled();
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
        const [row] = queryAll(fixture, '[data-testid="nat-table-row"]');

        row.classList.add('row-of-the-app');
        host.items.set(items('c', 'd'));
        await fixture.whenStable();

        expect(row.isConnected).toBe(false);
        expect(inner.mock.calls).toStrictEqual([[{ left: 0, top: 120, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: an error message takes the place of the rows and the region goes to the start', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 140, 0);

        host.dataStatus.set('error');
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-row"]')).toHaveLength(0);
        expect(inner.mock.calls).toStrictEqual([[{ left: 140, top: 0, behavior: 'instant' }]]);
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

    describe.each([
      {
        kind: 'follows the visible row to the other end of the table',
        count: 40,
        height: 40,
        expected: [[{ left: 0, top: 120, behavior: 'instant' }]]
      },
      { kind: 'holds on to the visible row, which moved less than a screen', count: 4, height: 40, expected: [] },
      { kind: 'holds on to a tall row, which moved past many low ones', count: 40, height: 10, expected: [] }
    ])('WHEN: Safari 27 $kind in a sort', ({ count, height, expected }) => {
      it(`THEN: it ${expected.length > 0 ? 'returns to its position' : 'leaves the offset alone'}`, async () => {
        host.items.set(items(...Array.from({ length: count }, (_, index) => `row-${index}`)));
        await fixture.whenStable();

        const inner = scrolled(region(), 0, 120);

        anchoring = true;
        apple = true;
        layOut(() => 0, height);
        host.state.set({ sorting: [{ id: 'rank', desc: true }] });
        await fixture.whenStable();

        expect(region().scrollTop).toBe(0);
        expect(inner.mock.calls).toStrictEqual(expected);
      });
    });

    describe('WHEN: Safari 27 scrolls a little although nothing moved in the table', () => {
      it('THEN: it returns to its position', async () => {
        const inner = scrolled(region(), 0, 120);
        const shift = (): number => (120 - region().scrollTop) / 12;
        const table = queryRequired(fixture, '[data-testid="nat-table-body"]').parentElement as HTMLElement;

        anchoring = true;
        apple = true;
        layOut(shift);
        table.getBoundingClientRect = (): DOMRect => new DOMRect(0, shift() - 10, 100, 80);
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
