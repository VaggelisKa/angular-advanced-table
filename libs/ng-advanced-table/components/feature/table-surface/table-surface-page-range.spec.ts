import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { NatTableDataStatus, NatTableQueryState } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable } from 'ng-advanced-table';

import { baseColumns, buildRows } from '../../test-helpers/table-data.helper';
import type { Row } from '../../test-helpers/table-data.helper';
import { root } from '../../test-helpers/table-dom.helper';
import { NatTablePager } from '../table-pager/table-pager';
import { NatTableSurface } from './table-surface';

type Renderer = 'grid' | 'list' | 'table and list' | 'table';

const pageAt = (pageIndex: number): Partial<NatTableQueryState> => ({ pagination: { pageIndex, pageSize: 10 } });

@Component({
  selector: 'nat-page-range-host',
  imports: [NatGrid, NatList, NatTable, NatTablePager, NatTableSurface],
  template: `
    <nat-table-surface
      [initialState]="initialState"
      [manualPageCount]="manualPageCount()"
      [mode]="mode()"
      [query]="query()"
      (paginationChange)="pages.push($event.pageIndex)"
      (queryChange)="onQueryChange($event)">
      <nat-table-pager />
      @switch (renderer()) {
        @case ('grid') {
          <nat-grid [columns]="columns" [data]="rows()" [dataStatus]="status()" accessibleName="Operations" />
        }
        @case ('table') {
          <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations" />
        }
        @case ('list') {
          <nat-list [columns]="columns" [data]="rows()" accessibleName="Operations" />
        }
        @case ('table and list') {
          <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations" />
          <nat-list [columns]="columns" [data]="rows()" accessibleName="Operations" />
        }
      }
    </nat-table-surface>
  `
})
class PageRangeHost {
  protected readonly columns = baseColumns;
  public readonly renderer = signal<Renderer>('grid');
  public readonly rows = signal<Row[]>(buildRows(30));
  public readonly status = signal<NatTableDataStatus>('success');
  public readonly mode = signal<'auto' | 'manual'>('auto');
  public readonly manualPageCount = signal<number | undefined>(undefined);
  public readonly query = signal<Partial<NatTableQueryState>>(pageAt(2));
  public readonly proposals: (number | undefined)[] = [];
  public readonly pages: number[] = [];
  public initialState: Partial<NatTableQueryState> = {};
  public accept = true;

  protected onQueryChange(next: Partial<NatTableQueryState>): void {
    this.proposals.push(next.pagination?.pageIndex);

    if (this.accept) {
      this.query.set(next);
    }
  }
}

describe('FEATURE: a page past the last one', () => {
  let fixture: ComponentFixture<PageRangeHost>;
  let host: PageRangeHost;

  const text = (): string => root(fixture).textContent;

  const mount = async (setup: (component: PageRangeHost) => void): Promise<void> => {
    fixture = TestBed.createComponent(PageRangeHost);
    host = fixture.componentInstance;
    setup(host);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageRangeHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
  });

  describe.each<Renderer>(['grid', 'table', 'list'])('GIVEN: a %s on its last page', (renderer) => {
    describe('WHEN: the app removes the rows of that page', () => {
      it('THEN: it moves to the page that is now the last', async () => {
        await mount((component) => component.renderer.set(renderer));

        const rows = buildRows(12);

        host.rows.set(rows);
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([1]);
        expect(text()).toContain(rows[11].name);
        expect(text()).toContain('Page 2 of 2');
      });
    });
  });

  describe('GIVEN: an app that keeps its own page', () => {
    describe('WHEN: the rows no longer reach it', () => {
      it('THEN: it proposes the last page once', async () => {
        await mount((component) => {
          component.accept = false;
        });

        host.rows.set(buildRows(12));
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([1]);
        expect(host.query()).toStrictEqual(pageAt(2));
      });
    });
  });

  describe('GIVEN: a table and a list that share one page', () => {
    describe('WHEN: the rows no longer reach it', () => {
      it('THEN: they propose the last page once', async () => {
        await mount((component) => component.renderer.set('table and list'));

        host.rows.set(buildRows(12));
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([1]);
        expect(host.pages).toStrictEqual([1]);
      });
    });
  });

  describe('GIVEN: a page that the table holds itself', () => {
    const mountUnbound = async (rowCount: number): Promise<void> => {
      await mount((component) => {
        component.accept = false;
        component.query.set({});
        component.initialState = pageAt(2);
        component.rows.set(buildRows(rowCount));
      });
    };

    describe('WHEN: the rows no longer reach it', () => {
      it('THEN: it moves to the last page and reports it', async () => {
        await mountUnbound(30);

        host.rows.set(buildRows(12));
        await fixture.whenStable();

        expect(host.pages).toStrictEqual([1]);
        expect(text()).toContain('Page 2 of 2');
      });
    });

    describe('WHEN: the rows do not reach it from the start', () => {
      it('THEN: it opens on the last page and reports it', async () => {
        await mountUnbound(12);

        expect(host.pages).toStrictEqual([1]);
        expect(host.proposals).toStrictEqual([1]);
        expect(text()).toContain('Page 2 of 2');
      });
    });

    describe('WHEN: the rows reach it from the start', () => {
      it('THEN: it reports nothing', async () => {
        await mountUnbound(30);

        expect(host.pages).toStrictEqual([]);
        expect(host.proposals).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: a filter that the app sets', () => {
    describe('WHEN: the matching rows still fill more than one page', () => {
      it('THEN: it moves to the last page of them and keeps the filter', async () => {
        const rows = buildRows(40);
        const columnFilters = [{ id: 'status', value: ['Healthy'] }];

        await mount((component) => {
          component.rows.set(rows);
          component.query.set(pageAt(3));
        });

        host.query.set({ ...pageAt(3), columnFilters });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([1]);
        expect(host.query().columnFilters).toStrictEqual(columnFilters);
        expect(text()).toContain(rows[39].name);
        expect(text()).toContain('Page 2 of 2');
      });
    });

    describe('WHEN: no row matches it', () => {
      it('THEN: it moves to the first page', async () => {
        await mount(() => undefined);

        host.query.set({ ...pageAt(2), columnFilters: [{ id: 'name', value: 'no such row' }] });
        await fixture.whenStable();

        expect(host.query().pagination?.pageIndex).toBe(0);
        expect(text()).toContain('Page 1 of 1');
      });
    });
  });

  describe('GIVEN: rows that arrive after the page is set', () => {
    describe('WHEN: they load', () => {
      it('THEN: it opens on that page', async () => {
        await mount((component) => component.rows.set([]));

        const rows = buildRows(30);

        host.rows.set(rows);
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([]);
        expect(text()).toContain(rows[29].name);
      });
    });

    describe('WHEN: only some are there and the table is still loading', () => {
      it('THEN: it keeps the page until loading ends', async () => {
        await mount((component) => {
          component.rows.set(buildRows(5));
          component.status.set('loading');
        });

        expect(host.proposals).toStrictEqual([]);

        host.status.set('success');
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([0]);
      });
    });
  });

  describe('GIVEN: rows that failed to load', () => {
    describe('WHEN: the ones left no longer reach the page', () => {
      it('THEN: it keeps the page for the next try', async () => {
        await mount(() => undefined);

        host.status.set('error');
        host.rows.set(buildRows(5));
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: manual pagination', () => {
    describe('WHEN: the page count drops below the page', () => {
      it('THEN: it leaves the page to the app', async () => {
        await mount((component) => {
          component.mode.set('manual');
          component.manualPageCount.set(3);
          component.rows.set(buildRows(10));
        });

        host.manualPageCount.set(1);
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([]);
      });
    });
  });
});
