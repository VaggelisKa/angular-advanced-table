import { Component } from '@angular/core';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatTableSurface, NatTableVirtualize],
  template: `
    <nat-table-surface
      [enableColumnResizing]="true"
      [state]="{ columnSizing: { resized: 130 }, columnPinning: { start: ['small', 'capped'], end: ['large', 'last'] } }">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Orders" data-testid="mixed" />
    </nat-table-surface>
    <nat-table-surface [enableColumnResizing]="true">
      <nat-grid [columns]="cappedColumns" [data]="rows" accessibleName="Capped" data-testid="all-capped" />
    </nat-table-surface>
    <nat-table-surface [enableColumnResizing]="true">
      <nat-grid [columns]="sizedColumns" [data]="rows" accessibleName="Sized" data-testid="sized" />
    </nat-table-surface>
    <nat-table-surface>
      <nat-grid
        [columns]="columns"
        [data]="manyRows"
        [natTableVirtualize]="{ rowHeight: 40 }"
        accessibleName="Virtual"
        data-testid="virtual" />
    </nat-table-surface>
  `,
  styles: `
    [data-testid='virtual'] {
      --nat-table-height: 200px;
    }
  `
})
export class ResizableGridFixture {
  protected readonly rows = [{ id: 'one' }];
  protected readonly manyRows = Array.from({ length: 100 }, (_, index) => ({ id: `row-${index}` }));
  protected readonly columns: ColumnDef<{ id: string }, unknown>[] = [
    { id: 'small', header: 'Small', size: 60 },
    { id: 'capped', header: 'Capped', maxSize: 90 },
    { id: 'resized', header: 'Resized' },
    { id: 'capped-later', header: 'Capped later', maxSize: 160 },
    { id: 'wide', header: 'Wide', minSize: 140 },
    { id: 'large', header: 'Large', size: 230 },
    { id: 'last', header: 'Last' }
  ];

  protected readonly cappedColumns: ColumnDef<{ id: string }, unknown>[] = [90, 210, 150, 400, 120].map((maxSize, index) => ({
    id: `capped-${index}`,
    header: `C${index}`,
    maxSize
  }));

  /** Their edges fall right below whole pixels at some widths. */
  protected readonly sizedColumns: ColumnDef<{ id: string }, unknown>[] = [130, 170, 200, 500].map((size, index) => ({
    id: `sized-${index}`,
    header: `S${index}`,
    size
  }));
}
