import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

import type { ColumnDef } from 'ng-advanced-table';
import { NatTable, NatTableCellTemplate } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

@Component({
  selector: 'app-root',
  host: { 'data-testid': 'app' },
  imports: [NatTable, NatTableCellTemplate, NatTableSurface],
  template: `
    <main data-testid="container">
      <button data-testid="small" type="button" (click)="rows.set(all.slice(0, 1))">One row</button>
      <button data-testid="large" type="button" (click)="rows.set(all)">100 rows</button>
      <button data-testid="unlimited" type="button" (click)="columns.set(unlimited)">No line limits</button>
      <button data-testid="controls" type="button" (click)="controls.set(true)">Show controls</button>
      <input aria-label="Before table" data-testid="before" />
      <nat-table-surface columnSizingMode="fixed" data-testid="surface">
        <nat-table
          [caption]="controls() ? 'Παραγγελίες' : undefined"
          [columns]="columns()"
          [data]="rows()"
          accessibleName="Orders"
          data-testid="host">
          @if (controls()) {
            <ng-template let-index="rowIndex" let-value natTableCell="field0">
              @if (index === 0) {
                <button data-testid="action" type="button" (click)="edited.set(true)">Edit</button>
                <input aria-label="Note" data-testid="note" size="4" />
              } @else {
                {{ value }}
              }
            </ng-template>
          }
        </nat-table>
      </nat-table-surface>
      <input aria-label="After table" data-testid="after" />
      <output data-testid="edited">{{ edited() }}</output>
    </main>
  `,
  styles: `
    main {
      --nat-table-max-height: 360px;
      max-width: 1200px;
    }

    .no-scroll {
      --nat-table-region-overflow-x: hidden;
      --nat-table-region-overflow-y: hidden;
    }
  `
})
class StaticTableFixture {
  protected readonly all = Array.from({ length: 100 }, (_, id) => ({ id }));
  protected readonly rows = signal(this.all.slice(0, 50));
  protected readonly controls = signal(false);
  protected readonly edited = signal(false);
  protected readonly limited: ColumnDef<{ id: number }, unknown>[] = Array.from({ length: 8 }, (_, index) => ({
    id: `field${index}`,
    header: `Field ${index}`,
    size: 140,
    accessorFn: (row) => row.id * 8 + index
  }));

  protected readonly unlimited = this.limited.map((column, index) => ({
    ...column,
    ...(index === 1 ? { cell: (): string => 'Donaudampfschifffahrtsgesellschaft '.repeat(3) } : {}),
    meta: { cellMaxLines: Infinity }
  })) as typeof this.limited;

  protected readonly columns = signal(this.limited);
}

// Only the Playwright server builds this entry point.
if (location.search === '?fixture=static-table') {
  document.documentElement.setAttribute('data-testid', 'document-root');
  void bootstrapApplication(StaticTableFixture);
} else {
  void import('./main');
}
