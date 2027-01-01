import { Component, signal } from '@angular/core';

import { NatGrid, NatTable } from 'ng-advanced-table';
import type { ColumnDef, NatTableUserState } from 'ng-advanced-table';

import { NatTableSurface } from '../feature/table-surface/table-surface';
import { withNatTableHeaderActions } from '../ui/table-header-actions/with-table-header-actions';

type Row = {
  readonly name: string;
  readonly region: string;
  readonly status: string;
};

@Component({
  selector: 'nat-move-scroll-host',
  imports: [NatGrid, NatTable, NatTableSurface],
  template: `
    <nat-table-surface
      [direction]="direction()"
      [enablePinning]="true"
      [enableReordering]="true"
      [state]="state()"
      (stateChange)="patch($event)">
      @if (isStatic()) {
        <nat-table [columns]="columns" [data]="rows" accessibleName="Services" />
      } @else {
        <nat-grid [columns]="columns" [data]="rows" accessibleName="Services" />
      }
    </nat-table-surface>
  `
})
export class MoveScrollHost {
  public readonly isStatic = signal(false);
  public readonly direction = signal<'ltr' | 'rtl'>('ltr');
  public readonly state = signal<Partial<NatTableUserState>>({ columnPinning: { start: ['name'], end: [] } });
  protected readonly rows: Row[] = [{ name: 'API', region: 'EU', status: 'Up' }];
  protected readonly columns = withNatTableHeaderActions<Row>(
    ['name', 'region', 'status'].map((key): ColumnDef<Row, unknown> => ({ accessorKey: key as keyof Row, header: key })),
    { enableColumnReorderActions: true }
  );

  protected patch(state: Partial<NatTableUserState>): void {
    this.state.update((current) => ({ ...current, ...state }));
  }
}
