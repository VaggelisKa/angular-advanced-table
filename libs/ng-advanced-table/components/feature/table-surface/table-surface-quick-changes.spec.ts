import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableDataStatus, NatTableQueryState, NatTableViewState } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';

import { NatTablePager } from '../table-pager/table-pager';
import { NatTableSurface } from './table-surface';

type Row = { readonly id: string; readonly name: string; readonly team: string };
type Grid = NatGrid<Row>;

const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } },
  { accessorKey: 'team', header: 'Team', meta: { label: 'Team' } }
];
const rows: Row[] = Array.from({ length: 50 }, (_, index) => ({ id: `r${index}`, name: `Name ${index}`, team: `Team ${index}` }));

@Component({
  selector: 'nat-quick-changes-host',
  imports: [NatGrid, NatTablePager, NatTableSurface],
  template: `
    <nat-table-surface
      [query]="query()"
      [state]="state()"
      enableColumnResizing
      enableMultiSort
      enablePinning
      enableSorting
      (queryChange)="onQueryChange($event)"
      (stateChange)="onStateChange($event)">
      <nat-grid [columns]="columns" [data]="rows" [dataStatus]="dataStatus()" accessibleName="Quick changes" enableRowSelection />
      <nat-table-pager />
    </nat-table-surface>
  `
})
class QuickChangesHost {
  protected readonly columns = columns;
  protected readonly rows = rows;
  public readonly query = signal<Partial<NatTableQueryState>>({
    sorting: [],
    globalFilter: '',
    columnFilters: [],
    pagination: { pageIndex: 0, pageSize: 10 }
  });

  public readonly state = signal<Partial<NatTableViewState>>({
    columnVisibility: {},
    columnPinning: { start: [], end: [] },
    columnSizing: {},
    rowSelection: {}
  });

  public readonly dataStatus = signal<NatTableDataStatus>('success');
  public readonly grid = viewChild.required<Grid>(NatGrid);
  public readonly queryProposals: Partial<NatTableQueryState>[] = [];
  public readonly stateProposals: Partial<NatTableViewState>[] = [];
  public accepts = true;

  protected onQueryChange(query: Partial<NatTableQueryState>): void {
    this.queryProposals.push(query);

    if (this.accepts) this.query.set(query);
  }

  protected onStateChange(state: Partial<NatTableViewState>): void {
    this.stateProposals.push(state);

    if (this.accepts) this.state.set(state);
  }
}

describe('FEATURE: changes to controlled state that arrive before the table renders again', () => {
  let fixture: ComponentFixture<QuickChangesHost>;
  let host: QuickChangesHost;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(QuickChangesHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  const toggleSort = (columnId: string, multi = true): void => host.grid().table.getColumn(columnId)?.toggleSorting(undefined, multi);

  const clickNext = (): void =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-testid="nat-table-pager-next"]')?.click();

  describe('GIVEN: an app that accepts every change', () => {
    it.each<{ readonly slice: string; readonly change: (grid: Grid, columnId: string) => void; readonly expected: object }>([
      {
        slice: 'columnFilters',
        change: (grid, columnId): void => grid.table.getColumn(columnId)?.setFilterValue('1'),
        expected: {
          columnFilters: [
            { id: 'name', value: '1' },
            { id: 'team', value: '1' }
          ]
        }
      },
      {
        slice: 'columnVisibility',
        change: (grid, columnId): void => grid.table.getColumn(columnId)?.toggleVisibility(false),
        expected: { columnVisibility: { name: false, team: false } }
      },
      {
        slice: 'columnPinning',
        change: (grid, columnId): void => grid.table.getColumn(columnId)?.pin('start'),
        expected: { columnPinning: { start: ['name', 'team'], end: [] } }
      },
      {
        slice: 'columnSizing',
        change: (grid, columnId): void => grid.patchState({ columnSizing: (current) => ({ ...current, [columnId]: 200 }) }),
        expected: { columnSizing: { name: 200, team: 200 } }
      }
    ])('WHEN: $slice changes for two columns, THEN: it keeps both in one proposal', async ({ change, expected }) => {
      change(host.grid(), 'name');
      change(host.grid(), 'team');
      await fixture.whenStable();

      expect({ ...host.query(), ...host.state() }).toMatchObject(expected);
      expect([...host.queryProposals, ...host.stateProposals]).toHaveLength(1);
    });

    describe('WHEN: a column is dragged wider right after another one changed', () => {
      it('THEN: it keeps both widths', async () => {
        host.grid().patchState({ columnSizing: (current) => ({ ...current, name: 200 }) });
        (fixture.nativeElement as HTMLElement)
          .querySelector('[data-testid="nat-table-resize-handle-team"]')
          ?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 0 }));
        document.dispatchEvent(new MouseEvent('mousemove', { clientX: 50 }));
        document.dispatchEvent(new MouseEvent('mouseup', { clientX: 50 }));
        await fixture.whenStable();

        expect(host.state().columnSizing).toStrictEqual({ name: 200, team: 200 });
      });
    });

    describe('WHEN: two columns are added to the sort', () => {
      it('THEN: it sorts by both', async () => {
        toggleSort('name');
        toggleSort('team');
        await fixture.whenStable();

        expect(host.query().sorting?.map(({ id }) => id)).toStrictEqual(['name', 'team']);
      });
    });

    describe('WHEN: a sorted column changes direction right before another change to the sort', () => {
      beforeEach(async () => {
        host.query.update((query) => ({ ...query, sorting: [{ id: 'name', desc: false }] }));
        await fixture.whenStable();
      });

      it('THEN: it keeps the new direction when a column is added', async () => {
        toggleSort('name');
        toggleSort('team');
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([
          { id: 'name', desc: true },
          { id: 'team', desc: false }
        ]);
      });

      it('THEN: it sorts by the last column alone when that one replaces the sort', async () => {
        toggleSort('team', false);
        toggleSort('name', false);
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'name', desc: true }]);
      });
    });

    describe('WHEN: a column leaves the sort twice while another one changes direction', () => {
      it('THEN: it stays out and the other one keeps its new direction', async () => {
        const sorting = [
          { id: 'name', desc: true },
          { id: 'team', desc: false }
        ];

        host.query.update((query) => ({ ...query, sorting }));
        await fixture.whenStable();
        toggleSort('team');
        toggleSort('name');
        toggleSort('name');
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'team', desc: true }]);
      });
    });

    describe('WHEN: the last sort step of a column is requested twice', () => {
      it('THEN: it does not bring the removed sort back', async () => {
        host.query.update((query) => ({ ...query, sorting: [{ id: 'name', desc: true }] }));
        await fixture.whenStable();
        toggleSort('name');
        toggleSort('name');
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([]);
      });
    });

    describe('WHEN: the next page button is clicked twice', () => {
      it('THEN: it goes two pages ahead', async () => {
        clickNext();
        clickNext();
        await fixture.whenStable();

        expect(host.query().pagination?.pageIndex).toBe(2);
      });

      it.each(['success', 'loading'] as const)(
        'THEN: it never proposes a page after the last one, data status %s',
        async (dataStatus) => {
          host.dataStatus.set(dataStatus);
          host.query.update((query) => ({ ...query, pagination: { pageIndex: 3, pageSize: 10 } }));
          await fixture.whenStable();
          clickNext();
          clickNext();
          await fixture.whenStable();

          expect(host.queryProposals.map(({ pagination }) => pagination?.pageIndex)).toStrictEqual([4]);
        }
      );
    });

    describe('WHEN: the page size changes right before the next page button is clicked', () => {
      it.each([
        { pageSize: 5, expected: { pageIndex: 7, pageSize: 5 } },
        { pageSize: 50, expected: { pageIndex: 0, pageSize: 50 } }
      ])('THEN: it goes to the next page that $pageSize rows per page leave', async ({ pageSize, expected }) => {
        host.query.update((query) => ({ ...query, pagination: { pageIndex: 3, pageSize: 10 } }));
        await fixture.whenStable();
        host.grid().table.setPageSize(pageSize);
        clickNext();
        await fixture.whenStable();

        expect(host.query().pagination).toStrictEqual(expected);
      });
    });
  });

  describe('GIVEN: an app that ignores changes', () => {
    describe('WHEN: rows are selected before and after a render', () => {
      it('THEN: it keeps the bound selection and later proposals leave out the ignored ones', async () => {
        host.accepts = false;
        host.grid().table.getRow('r0').toggleSelected(true);
        host.grid().table.getRow('r1').toggleSelected(true);
        await fixture.whenStable();

        expect(host.grid().table.atoms.rowSelection.get()).toStrictEqual({});

        host.grid().table.getRow('r2').toggleSelected(true);
        await fixture.whenStable();

        expect(host.stateProposals.map(({ rowSelection }) => rowSelection)).toStrictEqual([{ r0: true, r1: true }, { r2: true }]);
      });
    });
  });
});
