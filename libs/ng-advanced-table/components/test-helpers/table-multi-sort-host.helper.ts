import { Component, signal } from '@angular/core';

import { NatTable } from 'ng-advanced-table';
import type { NatTableUserState } from 'ng-advanced-table';

import { baseColumns, buildRows } from './table-data.helper';
import type { Row } from './table-data.helper';
import { NatTableSurface } from '../feature/table-surface/table-surface';
import { withNatTableHeaderActions } from '../ui/table-header-actions/with-table-header-actions';

@Component({
  selector: 'nat-multi-sort-host',
  imports: [NatTable, NatTableSurface],
  template: `
    <nat-table-surface
      [enableMultiSort]="true"
      [enablePinning]="true"
      [enableSorting]="true"
      [query]="tableState()"
      [state]="tableState()"
      (queryChange)="onTableStateChange($event)"
      (stateChange)="onTableStateChange($event)">
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Operations table" />
    </nat-table-surface>
  `
})
export class MultiSortHost {
  protected readonly rows = signal<Row[]>(buildRows(6));
  protected readonly columns = withNatTableHeaderActions(baseColumns);
  public readonly tableState = signal<Partial<NatTableUserState>>({});

  protected onTableStateChange(state: Partial<NatTableUserState>): void {
    this.tableState.update((current) => ({ ...current, ...state }));
  }
}
