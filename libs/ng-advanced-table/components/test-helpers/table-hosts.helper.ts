import { Component, signal } from '@angular/core';

import { NatTable } from 'ng-advanced-table';
import type { NatTableQueryState, NatTableUserState } from 'ng-advanced-table';

import { baseColumns, buildRows, getRowId, reorderableColumns } from './table-data.helper';
import type { Row } from './table-data.helper';
import { NatTableColumnVisibility } from '../feature/table-column-visibility/table-column-visibility';
import { NatTablePageSize } from '../feature/table-page-size/table-page-size';
import { NatTablePager } from '../feature/table-pager/table-pager';
import { NatTablePagination } from '../feature/table-pagination/table-pagination';
import { NatTableScrollControl } from '../feature/table-scroll-control/table-scroll-control';
import { NatTableSurface } from '../feature/table-surface/table-surface';
import { withNatTableHeaderActions } from '../ui/table-header-actions/with-table-header-actions';

@Component({
  selector: 'nat-table-host',
  imports: [NatTable, NatTableColumnVisibility, NatTablePageSize, NatTablePager, NatTableScrollControl, NatTableSurface],
  template: `
    <nat-table-surface
      [enablePinning]="true"
      [enableReordering]="true"
      [enableSorting]="true"
      [initialState]="initialState"
      [query]="tableState()"
      [state]="tableState()"
      (queryChange)="onTableStateChange($event)"
      (stateChange)="onTableStateChange($event)">
      <nat-table-column-visibility />
      <nat-table-page-size [pageSizeOptions]="pageSizeOptions" />
      <nat-table-pager />

      <nat-table [columns]="columns" [data]="rows()" [getRowId]="getRowId" accessibleName="Operations table" />

      <nat-table-scroll-control />
    </nat-table-surface>
  `
})
export class TableHost {
  protected readonly rows = signal<Row[]>(buildRows(6));
  protected readonly columns = withNatTableHeaderActions(reorderableColumns, {
    enableColumnReorderActions: true
  });

  protected readonly getRowId = getRowId;
  protected readonly pageSizeOptions = [2, 3, 5] as const;
  public readonly tableState = signal<Partial<NatTableUserState>>({});
  protected readonly initialState: Partial<NatTableUserState> = {
    pagination: {
      pageIndex: 1,
      pageSize: 2
    }
  };

  public stateChangeCalls = 0;
  protected onTableStateChange(state: Partial<NatTableUserState>): void {
    this.stateChangeCalls++;
    this.tableState.update((current) => ({ ...current, ...state }));
  }
}

@Component({
  selector: 'nat-pagination-toolbar-host',
  imports: [NatTable, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface [enablePinning]="true" [enableSorting]="true" [initialState]="initialState">
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations table" />
      <nat-table-pagination [pageSizeOptions]="pageSizeOptions" />
    </nat-table-surface>
  `
})
export class PaginationToolbarHost {
  protected readonly rows = signal<Row[]>(buildRows(6));
  protected readonly columns = baseColumns;
  protected readonly pageSizeOptions = [2, 3, 5] as const;
  protected readonly initialState: Partial<NatTableUserState> = {
    pagination: {
      pageIndex: 0,
      pageSize: 2
    }
  };
}

@Component({
  selector: 'nat-pagination-before-table-host',
  imports: [NatTable, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface [(query)]="query">
      <nat-table-pagination [pageSizeOptions]="pageSizeOptions()" />
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations table" />
    </nat-table-surface>
  `
})
export class PaginationBeforeTableHost {
  protected readonly rows = signal<Row[]>(buildRows(120));
  protected readonly columns = baseColumns;
  public readonly pageSizeOptions = signal<readonly number[]>([10, 25, 50]);
  public readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 0, pageSize: 10 } });
}
