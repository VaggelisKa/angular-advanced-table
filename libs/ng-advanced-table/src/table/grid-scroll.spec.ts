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
    vi.stubGlobal('CSS', { supports: (property: string) => property === 'overflow-anchor' && anchoring });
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
  });
});
