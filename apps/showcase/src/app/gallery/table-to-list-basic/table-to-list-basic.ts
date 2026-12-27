import { Component } from '@angular/core';

import { NatList } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

import { mockOrderColumns } from '../../mock-order/mock-order-columns';
import { generateMockOrderRows, getMockOrderRowId } from '../../mock-order/mock-order.util';
import { DemoCode } from '../../ui';

const mockOrderRows = generateMockOrderRows(8);

// Its `ngGridCellWidget` cell requires the grid's context and cannot render inside the list.
const demoColumns = mockOrderColumns.filter((column) => column.id !== 'actions');

const EXAMPLE_MARKUP = `<!-- Minimal composition: the surface provides the state scope, the list renders. -->
<nat-table-surface>
  <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" />
</nat-table-surface>`;

const EXAMPLE_TS = `// component.ts — columns are the same TanStack ColumnDefs the table uses;
// field labels come from meta.label (falling back to a string header).
protected readonly rows = orderRows;
protected readonly columns: ColumnDef<Order, unknown>[] = [
  { accessorKey: 'id', header: 'Order', meta: { label: 'Order' } },
  { accessorKey: 'customer', header: 'Customer', meta: { label: 'Customer' } }
  // ...
];`;

@Component({
  selector: 'app-table-to-list-basic',
  imports: [DemoCode, NatList, NatTableSurface],
  templateUrl: './table-to-list-basic.html',
  styleUrl: './table-to-list-basic.css'
})
export class TableToListBasic {
  protected readonly rows = mockOrderRows;
  protected readonly columns = demoColumns;
  protected readonly getRowId = getMockOrderRowId;
  protected readonly exampleMarkup = EXAMPLE_MARKUP;
  protected readonly exampleTs = EXAMPLE_TS;
}
