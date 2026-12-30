import { Component } from '@angular/core';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTableSurface],
  template: `
    <nat-table-surface
      [enableColumnResizing]="true"
      [state]="{ columnSizing: { resized: 130 }, columnPinning: { start: ['small', 'capped'], end: ['large', 'last'] } }">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Orders" data-testid="orders" />
    </nat-table-surface>
  `
})
export class ResizableGridFixture {
  protected readonly rows = [{ id: 'one' }];
  protected readonly columns: ColumnDef<{ id: string }, unknown>[] = [
    { id: 'small', header: 'Small', size: 60 },
    { id: 'capped', header: 'Capped', maxSize: 90 },
    { id: 'resized', header: 'Resized' },
    { id: 'capped-later', header: 'Capped later', maxSize: 160 },
    { id: 'wide', header: 'Wide', minSize: 140 },
    { id: 'large', header: 'Large', size: 230 },
    { id: 'last', header: 'Last' }
  ];
}
