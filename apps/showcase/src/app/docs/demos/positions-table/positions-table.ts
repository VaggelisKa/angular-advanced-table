import { Component } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

type PositionRow = {
  id: string;
  symbol: string;
  company: string;
};

@Component({
  selector: 'app-positions-table',
  imports: [NatGrid, NatTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Open positions" />
    </nat-table-surface>
  `
})
export class PositionsTable {
  protected readonly rows: readonly PositionRow[] = [
    { id: 'pos-1', symbol: 'AAPL', company: 'Apple' },
    { id: 'pos-2', symbol: 'MSFT', company: 'Microsoft' }
  ];

  protected readonly columns = [
    {
      accessorKey: 'symbol',
      header: 'Symbol',
      meta: { label: 'Symbol', rowHeader: true }
    },
    {
      accessorKey: 'company',
      header: 'Company',
      meta: { label: 'Company' }
    }
  ];
}
