import { Component, signal } from '@angular/core';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid, NatTable } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableFirstRows, NatTableVirtualize } from 'ng-advanced-table/virtualization';

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTable, NatTableFirstRows, NatTableSurface, NatTableVirtualize],
  template: `
    <button data-testid="clear-rows" type="button" (click)="rows.set([])">Clear rows</button>
    <nat-table-surface [enableColumnResizing]="renderer === 'ResizableGrid'">
      @if (renderer === 'NatTable') {
        <nat-table [columns]="columns" [data]="rows()" accessibleName="Orders" natTableFirstRows />
      } @else if (renderer === 'WindowedGrid') {
        <nat-grid [columns]="columns" [data]="rows()" [natTableVirtualize]="{ rowHeight: 40 }" accessibleName="Orders" />
      } @else if (renderer === 'TallWindowedGrid') {
        <nat-grid [columns]="columns" [data]="rows()" [natTableVirtualize]="{ rowHeight: 20 }" accessibleName="Orders" />
      } @else if (renderer === 'WideWindowedGrid') {
        <nat-grid [columns]="wideColumns" [data]="rows()" [natTableVirtualize]="{ rowHeight: 40 }" accessibleName="Orders" />
      } @else {
        <nat-grid [columns]="columns" [data]="rows()" accessibleName="Orders" />
      }
    </nat-table-surface>
  `,
  styles: `
    nat-table-surface {
      --nat-table-height: 400px;
    }
  `
})
export class ScrollBoxFixture {
  protected readonly renderer = new URLSearchParams(location.search).get('renderer');
  protected readonly rows = signal(Array.from({ length: 100 }, (_, id) => ({ id })));
  protected readonly columns: ColumnDef<{ id: number }, unknown>[] = [{ accessorKey: 'id', header: 'Id' }];
  protected readonly wideColumns = Array.from({ length: 12 }, (_, index) => ({
    id: `id-${index}`,
    accessorKey: 'id',
    header: 'Id',
    minSize: 300
  }));
}
