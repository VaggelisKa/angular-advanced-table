import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableQueryState, NatTableViewState } from 'ng-advanced-table';
import { NatList, NatTable } from 'ng-advanced-table';

import { NatTableSurface } from './table-surface';

type Row = {
  readonly id: string;
  readonly name: string;
};

const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: 'id', header: 'Id', meta: { label: 'Id', rowHeader: true } },
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name' } }
];

const rows: Row[] = [
  { id: 'r1', name: 'Alpha' },
  { id: 'r2', name: 'Beta' }
];

@Component({
  selector: 'nat-bound-query-host',
  imports: [NatTable, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" [(query)]="query" [(state)]="state" (queryChange)="queryChanges.push($event)">
      <nat-table [columns]="columns" [data]="rows" accessibleName="Bound table" />
    </nat-table-surface>
  `
})
class BoundQueryHost {
  protected readonly rows = rows;
  protected readonly columns = columns;
  public readonly query = signal<Partial<NatTableQueryState>>({ sorting: [{ id: 'name', desc: true }] });
  public readonly state = signal<Partial<NatTableViewState>>({});
  public readonly queryChanges: Partial<NatTableQueryState>[] = [];
  public readonly grid = viewChild.required(NatTable);
}

@Component({
  selector: 'nat-one-way-query-host',
  imports: [NatTable, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" [query]="query" (sortingChange)="proposals.push($event)">
      <nat-table [columns]="columns" [data]="rows" accessibleName="One-way table" />
    </nat-table-surface>
  `
})
class OneWayQueryHost {
  protected readonly rows = rows;
  protected readonly columns = columns;
  public readonly query: Partial<NatTableQueryState> = { sorting: [{ id: 'name', desc: true }] };
  public readonly proposals: unknown[] = [];
  public readonly grid = viewChild.required(NatTable);
}

@Component({
  selector: 'nat-bound-selection-host',
  imports: [NatList, NatTable, NatTableSurface],
  template: `
    <nat-table-surface [enableSorting]="true" [(state)]="state">
      <nat-table [columns]="columns" [data]="rows" accessibleName="Multi table" selectionMode="multiple" />
      <nat-list [columns]="columns" [data]="rows" accessibleName="Single list" selectionMode="single" />
    </nat-table-surface>
  `
})
class BoundSelectionHost {
  protected readonly rows = rows;
  protected readonly columns = columns;
  public readonly state = signal<Partial<NatTableViewState>>({ rowSelection: { r1: true, r2: true } });
  public readonly list = viewChild.required(NatList);
}

describe('FEATURE: surface bound state round trip', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe('GIVEN: a surface whose query binding controls sorting', () => {
    describe('WHEN: the user changes sorting and pagination in the same tick', () => {
      it('THEN: it writes both proposals back through the binding', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'id', desc: false }]);
        expect(host.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 5 });
      });
    });

    describe('WHEN: the consumer changes sorting and the user then hides a column', () => {
      it('THEN: it leaves the query binding untouched', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        host.query.update((query) => ({ ...query, sorting: [{ id: 'id', desc: true }] }));
        await fixture.whenStable();

        const queryBefore = host.query();
        const queryChangeCount = host.queryChanges.length;

        host.grid().patchState({ columnVisibility: { id: false } });
        await fixture.whenStable();

        expect(host.query()).toBe(queryBefore);
        expect(host.queryChanges).toHaveLength(queryChangeCount);
      });
    });

    describe('WHEN: the consumer resets sorting, the user hides a column, and then requests the earlier sort again', () => {
      it('THEN: it writes the requested sort back through the binding', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();

        host.query.update((query) => ({ ...query, sorting: [{ id: 'name', desc: true }] }));
        await fixture.whenStable();
        host.grid().patchState({ columnVisibility: { id: false } });
        await fixture.whenStable();

        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'id', desc: false }]);
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: false }]);
      });
    });

    describe('WHEN: the user changes sorting and then changes it back', () => {
      it('THEN: it writes both changes back through the binding', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'name', desc: true }] });
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'name', desc: true }]);
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'name', desc: true }]);
      });
    });

    describe('WHEN: the consumer resets an accepted sort and the user requests it again with a page change in the same tick', () => {
      it('THEN: it writes the requested sort back through the binding', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();
        host.query.update((query) => ({ ...query, sorting: [{ id: 'name', desc: true }] }));
        await fixture.whenStable();

        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 5 } });
        await fixture.whenStable();

        expect(host.query().sorting).toStrictEqual([{ id: 'id', desc: false }]);
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: false }]);
      });
    });

    describe('WHEN: the consumer releases sorting and then sets it back to the last written value', () => {
      it('THEN: it controls sorting with that value again', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();

        const writtenSorting = host.query().sorting;

        host.query.set({});
        await fixture.whenStable();
        host.query.set({ sorting: writtenSorting });
        await fixture.whenStable();

        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'id', desc: false }]);
      });
    });
    describe('WHEN: the consumer releases sorting by spreading it to undefined, the user pages, and the consumer clears the query', () => {
      it('THEN: it keeps the page the user moved to', async () => {
        const fixture = TestBed.createComponent(BoundQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 0, pageSize: 1 } });
        await fixture.whenStable();

        host.query.update((query) => ({ ...query, sorting: undefined }));
        await fixture.whenStable();
        host.grid().patchState({ pagination: { pageIndex: 1, pageSize: 1 } });
        await fixture.whenStable();

        host.query.set({});
        await fixture.whenStable();

        expect(host.grid().table.atoms.pagination.get()).toStrictEqual({ pageIndex: 1, pageSize: 1 });
      });
    });
  });

  describe('GIVEN: a surface whose one-way query binding controls sorting', () => {
    describe('WHEN: the user requests another sort and the consumer ignores it', () => {
      it('THEN: it emits the proposal and keeps the table on the bound sort', async () => {
        const fixture = TestBed.createComponent(OneWayQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([[{ id: 'id', desc: false }]]);
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'name', desc: true }]);
      });
    });

    describe('WHEN: the user requests the same rejected sort again', () => {
      it('THEN: it emits the proposal again', async () => {
        const fixture = TestBed.createComponent(OneWayQueryHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();
        host.grid().patchState({ sorting: [{ id: 'id', desc: false }] });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([[{ id: 'id', desc: false }], [{ id: 'id', desc: false }]]);
        expect(host.grid().table.atoms.sorting.get()).toStrictEqual([{ id: 'name', desc: true }]);
      });
    });
  });

  describe('GIVEN: a surface whose state binding controls a two-row selection shared by a multiple-select table and a single-select list', () => {
    describe('WHEN: the user sorts in the list', () => {
      it('THEN: it keeps both rows selected in the binding', async () => {
        const fixture = TestBed.createComponent(BoundSelectionHost);
        const host = fixture.componentInstance;

        await fixture.whenStable();
        host.list().patchState({ sorting: [{ id: 'name', desc: true }] });
        await fixture.whenStable();

        expect(host.state().rowSelection).toStrictEqual({ r1: true, r2: true });
      });
    });
  });
});
