import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableQueryState, NatTableViewState, SortingState } from 'ng-advanced-table';
import { NatTable } from 'ng-advanced-table';

import { NatTableSurface } from './table-surface';

type Row = {
  readonly id: string;
  readonly name: string;
};

const idColumn: ColumnDef<Row, unknown> = { accessorKey: 'id', header: 'Id', meta: { label: 'Id', rowHeader: true } };
const nameColumn: ColumnDef<Row, unknown> = { accessorKey: 'name', header: 'Name', meta: { label: 'Name' } };

const rows: Row[] = [
  { id: 'r1', name: 'Alpha' },
  { id: 'r2', name: 'Beta' }
];

@Component({
  selector: 'nat-unbound-surface-host',
  imports: [NatTable, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" (sortingChange)="sortingChanges.push($event)">
      <nat-table [columns]="columns()" [data]="rows" accessibleName="Ownership table" />
    </nat-table-surface>
  `
})
class UnboundSurfaceHost {
  protected readonly rows = rows;
  public readonly columns = signal([idColumn, nameColumn]);
  public readonly sortingChanges: SortingState[] = [];
  public readonly grid = viewChild.required(NatTable);
}

@Component({
  selector: 'nat-bound-surface-host',
  imports: [NatTable, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" [(query)]="query" [(state)]="state">
      <nat-table [columns]="columns()" [data]="rows" accessibleName="Bound table" />
    </nat-table-surface>
  `
})
class BoundSurfaceHost {
  protected readonly rows = rows;
  public readonly columns = signal([idColumn, nameColumn]);
  public readonly query = signal<Partial<NatTableQueryState>>({ sorting: [{ id: 'name', desc: true }] });
  public readonly state = signal<Partial<NatTableViewState>>({});
  public readonly grid = viewChild.required(NatTable);
}

describe('FEATURE: surface state ownership', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe('GIVEN: a surface without a state binding', () => {
    describe('WHEN: two state changes are committed in the same tick after an earlier change', () => {
      it('THEN: it keeps both changes and emits the sorting output', async () => {
        const fixture = TestBed.createComponent(UnboundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'name', desc: true }] });
        await fixture.whenStable();

        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: false }]);
        expect(host.grid().table.atoms.pagination.get()).toStrictEqual({ pageIndex: 0, pageSize: 5 });
        expect(host.sortingChanges.at(-1)).toStrictEqual([{ id: 'id', desc: false }]);
      });
    });

    describe('WHEN: the column definitions are reordered after a committed change', () => {
      it('THEN: it renders the new definition order', async () => {
        const fixture = TestBed.createComponent(UnboundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'name', desc: true }] });
        await fixture.whenStable();

        host.columns.set([nameColumn, idColumn]);
        await fixture.whenStable();

        expect(
          host
            .grid()
            .table.getVisibleLeafColumns()
            .map((column) => column.id)
        ).toStrictEqual(['name', 'id']);
      });
    });
  });

  describe('GIVEN: a surface with two-way query and state bindings where the query controls sorting', () => {
    describe('WHEN: the user changes sorting and pagination', () => {
      it('THEN: it writes both back through the binding and applies them', async () => {
        const fixture = TestBed.createComponent(BoundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'name', desc: true }]);

        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'id', desc: false }]);
        expect(host.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 5 });
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: false }]);
      });
    });

    describe('WHEN: the consumer sets sorting through the binding', () => {
      it('THEN: it applies the consumer value', async () => {
        const fixture = TestBed.createComponent(BoundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        host.query.set({ ...host.query(), sorting: [{ id: 'id', desc: true }] });
        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: true }]);
      });
    });

    describe('WHEN: the consumer spreads the echoed state to change sorting and then reorders the columns', () => {
      it('THEN: it keeps the carried-over slices uncontrolled and renders the new definition order', async () => {
        const fixture = TestBed.createComponent(BoundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        host.query.update((query) => ({ ...query, sorting: [{ id: 'id', desc: true }] }));
        await fixture.whenStable();
        host.columns.set([nameColumn, idColumn]);
        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: true }]);
        expect(
          host
            .grid()
            .table.getVisibleLeafColumns()
            .map((column) => column.id)
        ).toStrictEqual(['name', 'id']);
      });
    });

    describe('WHEN: the user changes only a view slice', () => {
      it('THEN: it writes the view binding and leaves the query binding untouched', async () => {
        const fixture = TestBed.createComponent(BoundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        const queryBefore = host.query();

        host.grid().patchState({ columnVisibility: { id: false } });
        await fixture.whenStable();

        expect(host.query()).toBe(queryBefore);
        expect(host.state().columnVisibility).toStrictEqual({ id: false });
      });
    });

    describe('WHEN: the consumer sets a query slice through the view binding', () => {
      it('THEN: it ignores it', async () => {
        const fixture = TestBed.createComponent(BoundSurfaceHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.state.set({ sorting: [{ id: 'id', desc: false }] } as Partial<NatTableViewState>);
        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'name', desc: true }]);
      });
    });
  });
});
