import { Component, signal } from '@angular/core';

import type { ColumnDef, NatTableQueryState } from 'ng-advanced-table';
import { NatGrid, NatList } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

import { mockOrderColumns } from '../../mock-order/mock-order-columns';
import type { MockOrderRow } from '../../mock-order/mock-order.type';
import { generateMockOrderRows, getMockOrderRowId } from '../../mock-order/mock-order.util';
import { DemoCode } from '../../ui';

const mockOrderRows = generateMockOrderRows(12);

// Its `ngGridCellWidget` cell requires the grid's context and cannot render inside the list.
const tableColumns = mockOrderColumns.filter((column) => column.id !== 'actions');

const getColumnConfigId = (column: ColumnDef<MockOrderRow, unknown>): string | undefined =>
  'accessorKey' in column && typeof column.accessorKey === 'string' ? column.accessorKey : column.id;

// Same ids as the table columns, so that the shared sorting state keeps applying.
// `meta.hiddenHeaderLabel` keeps the label screen-reader-only in the list.
const LIST_COLUMN_IDS = new Set(['id', 'customer', 'status', 'total']);

const listColumns = tableColumns
  .filter((column) => {
    const columnId = getColumnConfigId(column);

    return columnId !== undefined && LIST_COLUMN_IDS.has(columnId);
  })
  .map((column) => ({
    ...column,
    meta: { ...column.meta, label: undefined, hiddenHeaderLabel: column.meta?.label }
  }));

const EXAMPLE_MARKUP = `<!-- One surface, one state — a different column config per renderer. -->
<nat-table-surface [enableSorting]="true" [(query)]="query">
  @if (view() === 'table') {
    <nat-grid [columns]="tableColumns" [data]="rows" accessibleName="Orders" />
  } @else {
    <nat-list [columns]="listColumns" [data]="rows" accessibleName="Orders" />
  }
</nat-table-surface>`;

const EXAMPLE_TS = `// component.ts — the list gets a condensed config with the same column ids,
// so shared state (sorting on a shared column) keeps applying. Moving the
// visible label to meta.hiddenHeaderLabel removes the field labels from the
// list only (they stay screen-reader-only); the table keeps its headers.
protected readonly tableColumns = orderColumns;
protected readonly listColumns = orderColumns
  .filter((column) => ['id', 'customer', 'status', 'total'].includes(column.accessorKey))
  .map((column) => ({
    ...column,
    meta: { ...column.meta, label: undefined, hiddenHeaderLabel: column.meta?.label }
  }));`;

type DemoViewMode = 'table' | 'list';

@Component({
  selector: 'app-table-to-list-multi-config',
  imports: [DemoCode, NatList, NatGrid, NatTableSurface],
  templateUrl: './table-to-list-multi-config.html',
  styleUrl: './table-to-list-multi-config.css'
})
export class TableToListMultiConfig {
  protected readonly rows = mockOrderRows;
  protected readonly tableColumns = tableColumns;
  protected readonly listColumns = listColumns;
  protected readonly getRowId = getMockOrderRowId;

  protected readonly view = signal<DemoViewMode>('table');
  protected readonly query = signal<Partial<NatTableQueryState>>({});
  protected readonly exampleMarkup = EXAMPLE_MARKUP;
  protected readonly exampleTs = EXAMPLE_TS;
}
