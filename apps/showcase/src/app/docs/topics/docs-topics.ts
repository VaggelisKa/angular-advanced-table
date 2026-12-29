/* eslint-disable max-lines -- topic registry intentionally keeps docs IA, snippets, and embedded examples together */
import { CellTemplates } from '../demos/cell-templates/cell-templates';
import { KeyboardInteraction } from '../demos/keyboard-interaction/keyboard-interaction';
import { ListControls } from '../demos/list/list-controls';
import { ListCustomCells } from '../demos/list/list-custom-cells';
import { ListDataStates } from '../demos/list/list-data-states';
import { ListFlowLayout } from '../demos/list/list-flow-layout';
import { ListItemTemplate } from '../demos/list/list-item-template';
import { ListRenderer } from '../demos/list/list-renderer';
import { ListSelection } from '../demos/list/list-selection';
import { Pagination } from '../demos/pagination/pagination';
import { Pinning } from '../demos/pinning/pinning';
import { Reordering } from '../demos/reordering/reordering';
import { Resizing } from '../demos/resizing/resizing';
import { Responsive } from '../demos/responsive/responsive';
import { Search } from '../demos/search/search';
import { Selection } from '../demos/selection/selection';
import { SimpleSorting } from '../demos/simple-sorting/simple-sorting';
import { Sorting } from '../demos/sorting/sorting';
import { States } from '../demos/states/states';
import { StickyHeader } from '../demos/sticky-header/sticky-header';
import { SubHeaderRows } from '../demos/sub-header-rows/sub-header-rows';
import { Toolbar } from '../demos/toolbar/toolbar';
import { Virtualization } from '../demos/virtualization/virtualization';
import { VirtualizationIncrementalFetch } from '../demos/virtualization/virtualization-incremental-fetch';
import { VirtualizationRemoteWindow } from '../demos/virtualization/virtualization-remote-window';
import { VirtualizationWide } from '../demos/virtualization/virtualization-wide';
import { Visibility } from '../demos/visibility/visibility';
import { paginationSources } from '../docs-html-registry';
import type { DocsCodeSnippet, DocsTopicContent } from './docs-topic.type';
import { ThemingShowcase } from './theming-showcase';

const snippet = (id: string, label: string, language: string, code: string): DocsCodeSnippet => ({
  id,
  label,
  language,
  code: code.trim()
});

const sortingSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="true" [enablePinning]="true" [(query)]="query">
  <nat-grid [columns]="columns" [data]="data" accessibleName="Sorting demo table" />
</nat-table-surface>

<button type="button" (click)="sortBy('value', 'asc')">Sort by Value</button>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly query = signal<Partial<NatTableQueryState>>({
  sorting: [{ id: 'name', desc: false }]
});

readonly columns = withNatTableHeaderActions([
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } },
  { accessorKey: 'value', header: 'Value', meta: { label: 'Value', align: 'end' } }
]);

sortBy(id: string, dir: 'asc' | 'desc'): void {
  this.query.update((state) => ({
    ...state,
    sorting: [{ id, desc: dir === 'desc' }]
  }));
}
`
  )
];

const columnLayoutSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="true" [enablePinning]="true" [enableReordering]="true" [enableColumnResizing]="true" [stickyHeader]="true" [(state)]="view">
  <nat-grid [columns]="columns" [data]="data" accessibleName="Column layout demo table" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly view = signal<Partial<NatTableViewState>>({
  columnOrder: ['name', 'status', 'value'],
  columnPinning: { start: ['name'], end: ['value'] },
  columnVisibility: { status: false }
});

readonly columns = withNatTableHeaderActions(
  [
    // Columns pin, reorder, and resize by default once the surface enables them; a
    // participating column carries no flag. Opt one out with meta: { reorderable: false },
    // enablePinning: false, or enableResizing: false.
    { accessorKey: 'name', header: 'Name', meta: { label: 'Name' } },
    { accessorKey: 'status', header: 'Status', meta: { label: 'Status' } },
    { accessorKey: 'value', header: 'Value', meta: { label: 'Value', align: 'end' } }
  ],
  { enableColumnReorderActions: true }
);
`
  )
];

const paginationSnippets = [
  snippet('html', 'pagination.html', 'html', paginationSources.html),
  snippet('ts', 'pagination.ts', 'typescript', paginationSources.component),
  snippet('data', '../demo-data.ts', 'typescript', paginationSources.data)
];

const virtualizationSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface class="virtual-orders" [enablePinning]="true" [enableSorting]="true">
  <nat-grid
    [columns]="columns"
    [data]="rows"
    [natTableVirtualize]="{ rowHeight: 44 }"
    accessibleName="Ten thousand virtualized orders"
    subHeaderColumn="region" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { Component } from '@angular/core';

import { NatGrid, type ColumnDef } from 'ng-advanced-table';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';
import { NatTableSurface } from 'ng-advanced-table/components';

type Order = { id: string; region: string; total: number };

const regions = ['Americas', 'EMEA', 'APAC'] as const;

const generateOrders = (count: number): Order[] =>
  Array.from({ length: count }, (_, index) => ({
    id: \`order-\${index + 1}\`,
    region: regions[index % regions.length],
    total: index * 10
  }));

@Component({
  selector: 'app-orders-table',
  imports: [NatGrid, NatTableSurface, NatTableVirtualize],
  templateUrl: './orders-table.html'
})
export class OrdersTable {
  readonly rows = generateOrders(10_000);
  readonly columns: ColumnDef<Order, unknown>[] = [
    { accessorKey: 'id', header: 'Order', meta: { label: 'Order', rowHeader: true } },
    { accessorKey: 'region', header: 'Region', meta: { label: 'Region' } },
    { accessorKey: 'total', header: 'Total', meta: { label: 'Total', align: 'end' } }
  ];
}
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
.virtual-orders {
  --nat-table-height: 30rem;
}
`
  )
];

const virtualizationWideSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface class="weekly-sales" [state]="{ columnPinning: { start: ['name'], end: [] } }" columnSizingMode="fixed">
  <nat-grid [columns]="columns" [data]="rows" [natTableVirtualize]="{ rowHeight: 44 }" accessibleName="Units sold per week" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { Component } from '@angular/core';

import { NatGrid, type ColumnDef } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';

type ProductSales = { id: string; name: string; weeks: number[] };

const products: ProductSales[] = Array.from({ length: 10_000 }, (_, row) => ({
  id: \`product-\${row + 1}\`,
  name: \`Product \${row + 1}\`,
  weeks: Array.from({ length: 52 }, (_, week) => ((row + 1) * (week + 3)) % 500)
}));

@Component({
  selector: 'app-weekly-sales',
  imports: [NatGrid, NatTableSurface, NatTableVirtualize],
  templateUrl: './weekly-sales.html'
})
export class WeeklySales {
  readonly rows = products;
  readonly columns: ColumnDef<ProductSales, unknown>[] = [
    { accessorKey: 'name', header: 'Product', size: 160, meta: { rowHeader: true } },
    ...Array.from({ length: 52 }, (_, week): ColumnDef<ProductSales, unknown> => ({
      id: \`week-\${week + 1}\`,
      header: \`Week \${week + 1}\`,
      size: 110,
      accessorFn: ({ weeks }) => weeks[week]
    }))
  ];
}
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
.weekly-sales {
  --nat-table-height: 24rem;
}
`
  )
];

const virtualizationRemoteWindowSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface mode="manual">
  <nat-grid
    [columns]="columns"
    [data]="loadedWindow()"
    [getRowId]="getRowId"
    [natTableVirtualize]="{ rowHeight: 44 }"
    [remoteRowCount]="remoteTotal"
    [rowWindowOffset]="windowOffset()"
    accessibleName="Orders"
    (virtualRangeChange)="onRangeChange($event)">
    <ng-template natTableRowPlaceholder>
      <span class="skeleton" aria-hidden="true"></span>
    </ng-template>
  </nat-grid>
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { Component, signal } from '@angular/core';

import { NatGrid, NatTableRowPlaceholderTemplate } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize, type NatTableVirtualRangeChange } from 'ng-advanced-table/virtualization';

const WINDOW_SIZE = 200;

@Component({
  selector: 'app-orders-table',
  imports: [NatGrid, NatTableRowPlaceholderTemplate, NatTableSurface, NatTableVirtualize],
  templateUrl: './orders-table.html'
})
export class OrdersTable {
  // The server's total. The table renders placeholders for every row it does
  // not hold. Keep remoteTotal × rowHeight under ~16,000,000px of extent.
  readonly remoteTotal = 250_000;
  readonly loadedWindow = signal<Order[]>([]);
  readonly windowOffset = signal(0);
  readonly getRowId = (row: Order): string => row.id;

  // Both range bounds are logical positions in the remote dataset.
  protected onRangeChange(range: NatTableVirtualRangeChange): void {
    if (this.isCoveredByLoadedWindow(range)) {
      return;
    }

    const offset = Math.max(0, Math.min(range.startIndex, this.remoteTotal - WINDOW_SIZE));

    // Keep the previous window mounted until the fetched one arrives, then
    // replace it in one step — the fill never resets the scroll position.
    void fetchOrders({ offset, limit: WINDOW_SIZE }).then((window) => {
      this.loadedWindow.set(window);
      this.windowOffset.set(offset);
    });
  }
}
`
  )
];

const virtualizationFetchSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-grid
  [columns]="columns"
  [data]="rows()"
  [getRowId]="getRowId"
  [natTableVirtualize]="{ rowHeight: 44 }"
  accessibleName="Incrementally fetched orders"
  (virtualRangeChange)="onRangeChange($event)" />
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { Component, signal } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import { NatTableVirtualize, type NatTableVirtualRangeChange } from 'ng-advanced-table/virtualization';

const PAGE_SIZE = 100;
// Rows still below the mounted window when the next page starts loading.
const LOOKAHEAD = 25;

@Component({
  selector: 'app-orders-table',
  imports: [NatGrid, NatTableVirtualize],
  templateUrl: './orders-table.html'
})
export class OrdersTable {
  readonly rows = signal<Order[]>([]);
  readonly getRowId = (row: Order): string => row.id;

  private readonly isFetching = signal(false);

  // \`endIndex\` is an inclusive position in the CURRENT row model — the sorted,
  // filtered, paginated rows — not an index into the source array.
  protected onRangeChange(range: NatTableVirtualRangeChange): void {
    const loaded = this.rows().length;

    if (this.isFetching() || range.endIndex < loaded - LOOKAHEAD) {
      return;
    }

    this.isFetching.set(true);

    // Appending keeps the reader's scroll position and mounted window, and the
    // unmoved window emits no further range event — so this does not re-enter.
    void fetchOrders({ offset: loaded, limit: PAGE_SIZE }).then((page) => {
      this.rows.update((current) => [...current, ...page]);
      this.isFetching.set(false);
    });
  }
}
`
  )
];

const filteringSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="true" [enablePinning]="true" [(query)]="query">
  <app-table-search label="Search rows" placeholder="Type to filter" />
  <nat-grid [columns]="columns" [data]="rows" accessibleName="Searchable table" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly query = signal<Partial<NatTableQueryState>>({
  globalFilter: ''
});

readonly columns = withNatTableHeaderActions([
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } },
  { accessorKey: 'status', header: 'Status', meta: { label: 'Status' } }
]);
`
  )
];

const selectionSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="true" [enablePinning]="true" [state]="view()" (rowSelectionChange)="onRowSelectionChange($event)">
  <nat-table-toolbar accessibleName="Bulk actions">
    <button type="button" natToolbarItem [disabled]="selectedRows().length === 0">Delete selected</button>
  </nat-table-toolbar>

  <nat-grid
    [columns]="columns"
    [data]="rows()"
    [enableRowSelection]="true"
    selectionMode="multiple"
    accessibleName="Selectable rows" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly view = signal<Partial<NatTableViewState>>({ rowSelection: {} });

readonly columns = withNatTableSelectionColumn(
  withNatTableHeaderActions(baseColumns),
  { label: 'Select service' }
);

onRowSelectionChange(rowSelection: RowSelectionState): void {
  this.view.update((state) => ({ ...state, rowSelection }));
}
`
  )
];

const toolbarSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-toolbar accessibleName="Table actions">
  <button type="button" natToolbarItem natToolbarItemPosition="start">Refresh</button>
  <button type="button" natToolbarItem natTableExport exportFileName="positions">Export CSV</button>
</nat-table-toolbar>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly exportHandler: NatTableExportHandler<PositionRow> = async (context) => {
  const data = await context.getData();
  await this.exportApi.createFile(data);
};
`
  )
];

const keyboardSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [keybindings]="keybindings">
  <nat-grid [columns]="columns" [data]="rows" accessibleName="Keyboard demo table" />
</nat-table-surface>

<button type="button" natHotkeyA11y="rowActivate">Acknowledge row</button>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly keybindings: NatTableKeybindings = {
  rowActivate: ['Enter', 'Space'],
  columnReorderLeft: 'Control+Shift+ArrowLeft',
  columnReorderRight: 'Control+Shift+ArrowRight'
};
`
  )
];

const statesSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-grid [data]="rows()" [columns]="columns" [dataStatus]="status()" [error]="error()" accessibleName="Open positions">
  <ng-template natTableLoading>Loading positions</ng-template>
  <ng-template natTableEmpty let-filtered>
    {{ filtered ? 'No rows match the active filters.' : 'There are no positions.' }}
  </ng-template>
  <ng-template natTableError let-error>Positions could not be loaded</ng-template>
</nat-grid>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly status = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.loading);
readonly rows = signal<readonly PositionRow[]>([]);
readonly error = signal<unknown>(undefined);
`
  )
];

const listRendererSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
@if (view() === 'list') {
  <nat-table-surface [(query)]="query">
    <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" />
  </nat-table-surface>
} @else {
  <nat-table-surface [(query)]="query">
    <nat-grid [columns]="columns" [data]="rows" accessibleName="Orders" />
  </nat-table-surface>
}
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
protected readonly view = signal<'table' | 'list'>('list');
protected readonly query = signal<Partial<NatTableQueryState>>({});

// The list has no header UI — sorting is written through the surface query,
// so it survives swapping the renderer. The demo button cycles
// not sorted → descending → ascending and mirrors the direction (↕ / ↓ / ↑).
protected cycleSortByTotal(): void {
  const direction = this.sortDirection();
  let sorting: NatTableQueryState['sorting'] = [];

  if (direction === null) {
    sorting = [{ id: 'total', desc: true }];
  } else if (direction === 'desc') {
    sorting = [{ id: 'total', desc: false }];
  }

  this.query.update((current) => ({ ...current, sorting }));
}
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
/* Named field areas: area names are the column ids from the shared defs. */
nat-list {
  --nat-list-item-columns: minmax(0, 1fr) auto;
  --nat-list-item-areas: 'id total' 'customer status';
}
`
  )
];

const cellTemplatesSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface>
  <nat-grid [columns]="columns" [data]="rows()" accessibleName="Resources">
    <ng-template [natTableCellOf]="columns" let-row="row" let-status natTableCell="status">
      <span class="status-badge">{{ status }}</span>
      <button type="button" (click)="toggle(row.original)">
        {{ status === 'Active' ? 'Pause' : 'Activate' }}
      </button>
    </ng-template>
  </nat-grid>
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { NatGrid, NatTableCellTemplate, type ColumnDef } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

// The column definition keeps the data concerns; the template owns the markup.
protected readonly columns: ColumnDef<Resource, unknown>[] = [
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } },
  { accessorKey: 'status', header: 'Status', meta: { label: 'Status' } }
];

protected readonly rows = signal<readonly Resource[]>(RESOURCES);

protected toggle(resource: Resource): void {
  const status = resource.status === 'Active' ? 'Paused' : 'Active';

  this.rows.update((rows) => rows.map((row) => (row.id === resource.id ? { ...row, status } : row)));
}
`
  )
];

const subHeaderRowsSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [(query)]="query">
  <nat-grid
    [columns]="columns"
    [data]="rows"
    [subHeaderOrder]="useStatusOrder() ? statusOrder : undefined"
    accessibleName="Orders grouped by status"
    subHeaderColumn="status">
    <ng-template let-count="rowCountValue" let-value natTableSubHeader>
      <span class="sub-header-demo-label">{{ value }}</span>
      <span class="sub-header-demo-count">{{ count }} orders</span>
    </ng-template>
  </nat-grid>
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
protected readonly statusOrder: readonly string[] = ['Ready', 'Review', 'Queued'];
protected readonly query = signal<Partial<NatTableQueryState>>({});

// User sorting stays the visible sort and applies within groups — the forced
// group sort never appears in the surface query. The demo button cycles
// not sorted → descending → ascending and mirrors the direction (↕ / ↓ / ↑).
protected cycleSortByTotal(): void {
  const direction = this.sortDirection();
  let sorting: NatTableQueryState['sorting'] = [];

  if (direction === null) {
    sorting = [{ id: 'total', desc: true }];
  } else if (direction === 'desc') {
    sorting = [{ id: 'total', desc: false }];
  }

  this.query.update((current) => ({ ...current, sorting }));
}
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
nat-grid,
nat-list {
  --nat-table-sub-header-background: color-mix(in srgb, currentcolor 6%, transparent);
  --nat-table-font-weight-sub-header: 600;
}
`
  )
];

const listCustomCellsSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<!-- The list renders cells through the same flexRender pipeline as the table. -->
<ng-template #totalTemplate let-context>
  <strong>{{ context.getValue() | currency }}</strong>
</ng-template>

<nat-table-surface>
  <nat-list [columns]="columns()" [data]="rows" accessibleName="Orders" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
private readonly totalTemplate = viewChild<TemplateRef<unknown>>('totalTemplate');

protected readonly columns = computed<ColumnDef<Order, unknown>[]>(() => [
  // 1. Text: return a string from the cell def.
  { accessorKey: 'customer', header: 'Customer', meta: { label: 'Customer' }, cell: (info) => info.getValue<string>() },

  // 2. Component: flexRenderComponent with typed inputs.
  {
    accessorKey: 'status',
    header: 'Status',
    meta: { label: 'Status' },
    cell: (info) => flexRenderComponent(OrderStatusBadge, { inputs: { status: info.getValue() } })
  },

  // 3. Template: return a TemplateRef; the cell context is the template's $implicit.
  { accessorKey: 'total', header: 'Total', meta: { label: 'Total' }, cell: () => this.totalTemplate() }
]);
`
  )
];

const listFlowLayoutSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<!-- Flow layout: wrapping slots instead of fixed grid tracks. -->
<nat-table-surface>
  <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" itemLayout="flow" />
</nat-table-surface>
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
/* One width token per visible column id: a percentage of the line, 100% for a
   whole line. With no tokens set, the fields share the line equally.
   Stacking label over value keeps a field's minimum width at its longest
   word, so a value that fits its slot wraps internally before the field
   moves down. */
nat-list {
  --nat-list-field-width-customer: 50%;
  --nat-list-field-width-total: 25%;
  --nat-list-field-width-change: 25%;
  --nat-list-field-width-note: 100%;
  --nat-list-field-flex-direction: column;
}
`
  )
];

const listDataStatesSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<!-- dataStatus drives the built-in loading, empty, and error list items. -->
<nat-table-surface>
  <nat-list [columns]="columns" [data]="rows()" [dataStatus]="dataStatus()" accessibleName="Orders" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
// The consumer owns fetching, retries, and error handling; the list only
// renders the state you hand it.
protected readonly dataStatus = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.loading);
protected readonly rows = signal<Order[]>([]);

private async load(): Promise<void> {
  this.dataStatus.set(NAT_TABLE_DATA_STATUS.loading);

  try {
    this.rows.set(await this.api.fetchOrders());
    this.dataStatus.set(NAT_TABLE_DATA_STATUS.success);
  } catch {
    this.dataStatus.set(NAT_TABLE_DATA_STATUS.error);
  }
}
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
/* All three states share one base shape; shared tokens restyle them together. */
nat-list {
  --nat-list-state-justify: center;
  --nat-list-state-min-height: 8rem;
}
`
  )
];

const listItemTemplateSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface>
  <nat-list
    [columns]="columns"
    [data]="rows()"
    accessibleName="Orders"
    enableRowActivation
    (rowActivate)="open($event.rowData)">
    <!-- Replaces the built-in fields; the list keeps the item element. -->
    <ng-template [natListItemOf]="columns" let-order natListItem>
      <article class="order-card">
        <!-- Names the item's activator button. -->
        <p class="order-card-customer" natListItemLabel>{{ order.customer }}</p>
        <app-order-status-badge [status]="order.status" />
        <p>{{ order.id }} · {{ order.total | currency }}</p>
        <button type="button" (click)="markReady(order)">Mark ready</button>
      </article>
    </ng-template>
  </nat-list>
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { NatList, NatListItemLabel, NatListItemTemplate, type ColumnDef } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

@Component({
  imports: [CurrencyPipe, NatList, NatListItemLabel, NatListItemTemplate, NatTableSurface, OrderStatusBadge],
  templateUrl: './orders.html'
})
export class Orders {
  // Columns still drive sorting, filtering, and the shared surface state.
  protected readonly columns: ColumnDef<Order, unknown>[] = orderColumns;
  protected readonly rows = signal<readonly Order[]>(ORDERS);

  protected markReady(order: Order): void {
    this.rows.update((rows) => rows.map((row) => (row.id === order.id ? { ...row, status: 'Ready' } : row)));
  }
}
`
  )
];

const listSelectionSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<!-- Same selection engine as the table: enable it, add a selection column. -->
<nat-table-surface [(state)]="state">
  <nat-list [columns]="columns" [data]="rows" [enableRowSelection]="true" accessibleName="Orders" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
// withNatTableSelectionColumn renders a real checkbox per item. Its header is
// the select-all checkbox, which a list would otherwise repeat as the field
// label, so give the column a screen-reader-only label instead.
protected readonly columns = withNatTableSelectionColumn(orderColumns, { columnId: 'select' }).map((column) =>
  column.id === 'select' ? { ...column, meta: { ...column.meta, hiddenHeaderLabel: 'Select order' } } : column
);

// Selection lives in the shared surface state, so it reads back like any slice.
protected readonly selectedCount = computed(() => Object.values(this.state().rowSelection ?? {}).filter(Boolean).length);
`
  ),
  snippet(
    'css',
    'CSS',
    'css',
    `
/* Selected items expose data-selected for styling. */
nat-list {
  --nat-list-item-background-selected: color-mix(in srgb, currentcolor 8%, transparent);
}
`
  )
];

const listControlsSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<!-- Companion controls resolve the list as their controller — nothing list-specific. -->
<nat-table-surface [(query)]="query">
  <nat-table-column-visibility label="Fields" />

  <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" />

  <nat-table-pagination [pageSizeOptions]="[5, 10, 20]" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
// Mounting the pagination companion registers pagination on the surface, and
// the shared engine pages the list. Column-visibility chips toggle fields.
protected readonly query = signal<Partial<NatTableQueryState>>({});
`
  )
];

const themingSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="true" [initialState]="initialState" class="ledger-surface">
  <nat-grid [columns]="columns" [data]="rows" accessibleName="Themed orders table" />
  <nat-table-scroll-control />
</nat-table-surface>

<nat-table-surface [initialState]="initialState" class="ledger-surface ledger-list-surface">
  <nat-list [columns]="columns" [data]="rows" accessibleName="Themed orders list" />
</nat-table-surface>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
import { NatList, NatGrid } from 'ng-advanced-table';
import { NatTableScrollControl, NatTableSurface, withNatTableHeaderActions } from 'ng-advanced-table/components';

readonly rows = generateMockOrderRows(5);
readonly initialState = {
  sorting: [{ id: 'total', desc: true }],
} satisfies Partial<NatTableUserState>;

readonly columns = withNatTableHeaderActions(baseColumns, {
  enableColumnPinActions: false,
  sortIndicator: ({ sortState }) => (sortState === 'asc' ? '↑' : sortState === 'desc' ? '↓' : '↕'),
});
`
  ),
  snippet(
    'css',
    'Theme CSS',
    'css',
    `
.ledger-surface {
  --nat-table-color-text: #26312f;
  --nat-table-color-text-muted: #667570;
  --nat-table-color-accent: #0f766e;
  --nat-table-color-success: #0f766e;
  --nat-table-color-warning: #9a5b13;
  --nat-table-card-background: #edf3f1;
  --nat-table-card-border-color: #cbd8d4;
  --nat-table-card-shadow: 0 18px 42px rgb(31 49 45 / 12%);
  --nat-table-space-card: 18px;
  --nat-table-radius-card: 6px;
  --nat-table-font-family: 'Aptos', 'Segoe UI', system-ui, sans-serif;
  --nat-table-font-size-header: 0.82rem;
  --nat-table-letter-spacing-header: 0;
  --nat-table-text-transform-header: none;
  --nat-table-line-height-cell: 1.5;
  --nat-table-font-weight-row-header: 700;
  --nat-table-region-background: #fbfcfb;
  --nat-table-region-border-color: #cbd8d4;
  --nat-table-region-border-width: 1px;
  --nat-table-header-background: #26312f;
  --nat-table-header-color: #f8fbfa;
  --nat-table-header-border-color: #26312f;
  --nat-table-row-background: #fbfcfb;
  --nat-table-row-background-hover: #eef6f3;
  --nat-table-row-background-focus: #e4efec;
  --nat-table-cell-border-color: #dde7e3;
  --nat-table-last-row-border-width: 1px;
  --nat-table-cell-color-positive: #0f766e;
  --nat-table-cell-color-warning: #9a5b13;
  --nat-table-cell-color-neutral: #667570;
  --nat-table-focus-ring-color: #0f766e;
  --nat-table-sort-icon-color-active: #f8fbfa;
  --nat-table-sort-icon-color-idle: rgb(248 251 250 / 68%);
  --nat-table-sort-icon-color-hover: #f8fbfa;
  --nat-table-sort-button-color-sorted: #f8fbfa;
  --nat-table-space-header-actions-gap: 8px;
  --nat-table-sort-icon-min-width: 1rem;
  --nat-table-space-cell-y: 15px;
  --nat-table-space-cell-x: 18px;
  --nat-table-radius-region: 4px;
  --nat-table-hover-lift: none;
  --nat-table-focus-ring-width: 3px;
  --nat-table-scroll-control-gap: 12px;
  --nat-table-scroll-button-min-inline-size: 44px;
  --nat-table-scroll-button-min-block-size: 44px;
  --nat-table-scroll-button-padding-x: 12px;
  --nat-table-scroll-button-color: #f8fbfa;
  --nat-table-scroll-button-background: #0f766e;
  --nat-table-scroll-button-background-hover: #115e59;
  --nat-table-scroll-button-border-color: #0f766e;
  --nat-table-scroll-button-disabled-opacity: 0.62;
  --nat-table-scroll-icon-size: 1.2rem;
  --nat-table-scroll-range-gap: 12px;
  --nat-table-font-size-scroll-position: 0.78rem;
  --nat-table-scroll-position-color: #46675e;
  --nat-table-scroll-range-min-inline-size: 9rem;
  --nat-table-scroll-range-track-block-size: 8px;
  --nat-table-scroll-range-track-color: #acd8cb;
  --nat-table-scroll-range-track-border: 1px solid #669b8c;
  --nat-table-scroll-range-track-radius: 2px;
  --nat-table-scroll-range-thumb-inline-size: 22px;
  --nat-table-scroll-range-thumb-block-size: 22px;
  --nat-table-scroll-range-thumb-color: #0f766e;
  --nat-table-scroll-range-thumb-border: 3px solid #fbfcfb;
  --nat-table-scroll-range-thumb-radius: 4px;
  --nat-table-scroll-range-disabled-opacity: 0.62;

  display: block;
  color-scheme: light;
}

/* The list renderer follows the same ledger palette; the --nat-list-*
   tokens lay each item out as named field areas (area names are column ids). */
.ledger-list-surface {
  --nat-list-gap: 10px;
  --nat-list-item-areas: 'id total' 'customer status';
  --nat-list-item-columns: 1fr auto;
  --nat-list-item-gap: 6px;
  --nat-list-item-padding: 14px 16px;
  --nat-list-item-background: #fbfcfb;
  --nat-list-item-border-color: #cbd8d4;
  --nat-list-last-item-border-width: 1px;
  --nat-list-item-radius: 6px;
}

[data-theme='dark'] .ledger-surface {
  --nat-table-color-text: #dfe8e5;
  --nat-table-color-text-muted: #9fb1ab;
  --nat-table-color-accent: #5eead4;
  --nat-table-color-success: #5eead4;
  --nat-table-color-warning: #f8c572;
  --nat-table-card-background: #111c1a;
  --nat-table-card-border-color: #30413d;
  --nat-table-card-shadow: 0 18px 44px rgb(3 10 9 / 46%);
  --nat-table-region-background: #15211f;
  --nat-table-region-border-color: #30413d;
  --nat-table-header-background: #dce8e4;
  --nat-table-header-color: #17211f;
  --nat-table-header-border-color: #dce8e4;
  --nat-table-row-background: #15211f;
  --nat-table-row-background-hover: #1d2d2a;
  --nat-table-row-background-focus: #243632;
  --nat-table-cell-border-color: #253632;
  --nat-table-cell-color-positive: #5eead4;
  --nat-table-cell-color-warning: #f8c572;
  --nat-table-cell-color-neutral: #c5d3cf;
  --nat-table-focus-ring-color: #5eead4;
  --nat-table-sort-icon-color-active: #17211f;
  --nat-table-sort-icon-color-idle: rgb(23 33 31 / 62%);
  --nat-table-sort-icon-color-hover: #17211f;
  --nat-table-sort-button-color-sorted: #17211f;
  --nat-table-scroll-button-color: #17211f;
  --nat-table-scroll-button-background: #5eead4;
  --nat-table-scroll-button-background-hover: #99f6e4;
  --nat-table-scroll-button-border-color: #5eead4;
  --nat-table-scroll-position-color: #c5d3cf;
  --nat-table-scroll-range-track-color: #3d5f57;
  --nat-table-scroll-range-track-border: 1px solid #6c8b83;
  --nat-table-scroll-range-thumb-color: #5eead4;
  --nat-table-scroll-range-thumb-border: 3px solid #15211f;

  color-scheme: dark;
}

/* Custom properties are not force-adjusted, so in forced-colors (Windows High
   Contrast) mode this palette would keep its values while the browser forces
   backgrounds to the system colours — the light header text would end up
   near-white on white. Hand the colour tokens back to the system keywords so
   the forced palette governs; the demo is about token plumbing, not the
   specific colours. Consumers theming the table should do the same. */
@media (forced-colors: active) {
  .ledger-surface,
  [data-theme='dark'] .ledger-surface {
    --nat-table-color-text: CanvasText;
    --nat-table-color-text-muted: CanvasText;
    --nat-table-color-accent: LinkText;
    --nat-table-color-success: CanvasText;
    --nat-table-color-warning: CanvasText;
    --nat-table-card-background: Canvas;
    --nat-table-card-border-color: CanvasText;
    --nat-table-card-shadow: none;
    --nat-table-region-background: Canvas;
    --nat-table-region-border-color: CanvasText;
    --nat-table-header-background: Canvas;
    --nat-table-header-color: CanvasText;
    --nat-table-header-border-color: CanvasText;
    --nat-table-row-background: Canvas;
    --nat-table-row-background-hover: Canvas;
    --nat-table-row-background-focus: Canvas;
    --nat-table-cell-border-color: CanvasText;
    --nat-table-cell-color-positive: CanvasText;
    --nat-table-cell-color-warning: CanvasText;
    --nat-table-cell-color-neutral: CanvasText;
    --nat-table-focus-ring-color: Highlight;
    --nat-table-sort-icon-color-active: CanvasText;
    --nat-table-sort-icon-color-idle: CanvasText;
    --nat-table-sort-icon-color-hover: CanvasText;
    --nat-table-sort-button-color-sorted: CanvasText;
    --nat-table-scroll-button-color: ButtonText;
    --nat-table-scroll-button-background: ButtonFace;
    --nat-table-scroll-button-background-hover: ButtonFace;
    --nat-table-scroll-button-border-color: ButtonText;
    --nat-table-scroll-position-color: CanvasText;
  }

  .ledger-list-surface {
    --nat-list-item-background: Canvas;
    --nat-list-item-border-color: CanvasText;
  }
}


[data-theme='dark'] .ledger-list-surface {
  --nat-list-item-background: #15211f;
  --nat-list-item-border-color: #30413d;
}
`
  )
];

const responsiveSnippets = [
  snippet(
    'html',
    'HTML',
    'html',
    `
<nat-table-surface [enableSorting]="!isMobile()" [enablePinning]="!isMobile()" [enableColumnResizing]="!isMobile()" [(query)]="query">
  <nat-grid [columns]="columns()" [data]="data" accessibleName="Responsive capabilities demo table" />
</nat-table-surface>

<button type="button" (click)="sortByValue()">Sort by Value</button>
`
  ),
  snippet(
    'ts',
    'TS',
    'typescript',
    `
readonly isMobile = toSignal(
  inject(BreakpointObserver)
    .observe('(max-width: 767px)')
    .pipe(map((result) => result.matches)),
  { initialValue: false }
);

readonly columns = computed(() => {
  const mobile = this.isMobile();

  return withNatTableHeaderActions(baseColumns, {
    enableSortActions: !mobile,
    enableColumnPinActions: !mobile
  });
});

// The sort sheet writes the same state slice the (now hidden) header sort
// button would have written, so sorting keeps working when the UI is hidden.
sortByValue(): void {
  this.query.update((current) => ({
    ...current,
    sorting: [{ id: 'value', desc: true }]
  }));
}
`
  )
];

const TOPIC_CONTENT: readonly DocsTopicContent[] = [
  {
    id: 'quick-start',
    contents: [
      { label: 'Install', path: '#install' },
      { label: 'First table', path: '#first-table' },
      { label: 'Core only', path: '#core-only-table' },
      { label: 'Controls', path: '#add-companion-controls' },
      { label: 'Defaults', path: '#authoring-defaults' },
      { label: 'Agent skill', path: '#agent-skill' },
      { label: 'Releases', path: '#release-channels' },
      { label: 'Migration', path: '#upgrading-from-tanstack-v8' },
      { label: 'Next steps', path: '#next-steps' }
    ],
    blocks: [{ kind: 'markdown', id: 'quick-start-prose', markdownPath: '/docs/quick-start.md' }],
    related: [
      { label: 'Composition', path: '/docs/composition' },
      { label: 'Columns', path: '/docs/columns' }
    ]
  },
  {
    id: 'tanstack-v9-migration',
    contents: [
      { label: 'What you need to do', path: '#what-you-need-to-do' },
      { label: 'Run the codemod', path: '#run-the-codemod' },
      { label: 'What stays the same', path: '#what-stays-the-same' },
      { label: 'Column and table meta', path: '#column-and-table-meta' },
      { label: 'Column pinning', path: '#column-pinning' },
      { label: 'Sorting functions', path: '#sorting-functions' },
      { label: 'Reading table state', path: '#reading-table-state' },
      { label: 'Row selection', path: '#row-selection' },
      { label: 'Cell renderers', path: '#cell-renderers' },
      { label: 'Custom render content', path: '#custom-render-content' }
    ],
    blocks: [{ kind: 'markdown', id: 'tanstack-v9-migration-prose', markdownPath: '/docs/tanstack-v9-migration.md' }],
    related: [
      { label: 'Columns', path: '/docs/columns' },
      { label: 'State', path: '/docs/state' }
    ]
  },
  {
    id: 'composition',
    contents: [
      { label: 'Entry point responsibilities', path: '#entry-point-responsibilities' },
      { label: 'Surface and controller', path: '#surface-and-controller' },
      { label: 'Input ownership', path: '#which-element-owns-which-input' },
      { label: 'Detached controls', path: '#detached-controls' },
      { label: 'Toolbar composition', path: '#toolbar-composition' },
      { label: 'Consumer-owned search', path: '#consumer-owned-search' },
      { label: 'Scope', path: '#scope' }
    ],
    blocks: [{ kind: 'markdown', id: 'composition-prose', markdownPath: '/docs/composition.md' }],
    related: [
      { label: 'Toolbar and actions', path: '/docs/toolbar-actions' },
      { label: 'Filtering and search', path: '/docs/filtering-search' },
      { label: 'Render metrics', path: '/docs/render-metrics' }
    ]
  },
  {
    id: 'columns',
    contents: [
      { label: 'Basic shape', path: '#basic-column-shape' },
      { label: 'Metadata', path: '#column-metadata' },
      { label: 'Cell templates', path: '#cell-templates' },
      { label: 'Custom cells', path: '#custom-cell-components' }
    ],
    blocks: [
      { kind: 'markdown', id: 'columns-prose', markdownPath: '/docs/columns.md' },
      {
        kind: 'example',
        id: 'cell-templates',
        title: 'Cell templates in the host template',
        description: 'The status column renders a projected template, so its button calls a host method directly.',
        component: CellTemplates,
        snippets: cellTemplatesSnippets
      }
    ],
    related: [
      { label: 'Column layout', path: '/docs/column-layout' },
      { label: 'Export', path: '/docs/export' }
    ]
  },
  {
    id: 'state',
    contents: [
      { label: 'State slices', path: '#state-slices' },
      { label: 'Controlled state', path: '#own-one-slice' },
      { label: 'Manual data handling', path: '#manual-data-handling' }
    ],
    blocks: [{ kind: 'markdown', id: 'state-prose', markdownPath: '/docs/state.md' }],
    related: [
      { label: 'Data lifecycle', path: '/docs/data-lifecycle' },
      { label: 'Pagination', path: '/docs/pagination' }
    ]
  },
  {
    id: 'data-lifecycle',
    contents: [
      { label: 'State model', path: '#state-model' },
      { label: 'State rows', path: '#basic-fetching' },
      { label: 'Manual data handling', path: '#manual-data-handling' }
    ],
    blocks: [
      { kind: 'markdown', id: 'data-lifecycle-prose', markdownPath: '/docs/data-lifecycle.md' },
      {
        kind: 'example',
        id: 'table-states',
        title: 'State rows stay inside the table',
        description: 'Loading, empty, error, transition, and refresh states use table-owned body rows with app-owned lifecycle logic.',
        component: States,
        snippets: statesSnippets
      }
    ],
    related: [
      { label: 'State', path: '/docs/state' },
      { label: 'Filtering and search', path: '/docs/filtering-search' }
    ]
  },
  {
    id: 'sorting',
    contents: [
      { label: 'When to use sorting', path: '#when-to-use-sorting' },
      { label: 'Controlled sorting', path: '#controlled-sorting' },
      { label: 'Multi-column sorting', path: '#multi-column-sorting' },
      { label: 'Custom sort indicators', path: '#custom-sort-indicators' },
      { label: 'Pinned columns variant', path: '#pinned-columns-variant' },
      { label: 'Hiding sort UI does not disable sorting', path: '#hiding-sort-ui-does-not-disable-sorting' }
    ],
    blocks: [
      { kind: 'markdown', id: 'sorting-prose', markdownPath: '/docs/sorting.md' },
      {
        kind: 'example',
        id: 'sorting',
        title: 'Single and multi-column sorting',
        description: 'The table state owns sorting while header actions and app controls can update the same slice.',
        component: Sorting,
        snippets: sortingSnippets
      },
      {
        kind: 'example',
        id: 'sorting-pinned-columns',
        title: 'Sorting with pinned columns',
        description: 'Pinned columns stay fixed while sortable headers continue to update table state.',
        component: SimpleSorting,
        snippets: sortingSnippets
      }
    ],
    related: [
      { label: 'State', path: '/docs/state' },
      { label: 'Column layout', path: '/docs/column-layout' },
      { label: 'Responsive capabilities', path: '/docs/responsive-capabilities' },
      { label: 'Sub-header rows', path: '/docs/sub-header-rows' }
    ]
  },
  {
    id: 'filtering-search',
    contents: [
      { label: 'Search is app-owned', path: '#search-is-app-owned' },
      { label: 'Search control', path: '#search-control' },
      { label: 'Global filters', path: '#global-filters' },
      { label: 'Column filters', path: '#column-filters' }
    ],
    blocks: [
      { kind: 'markdown', id: 'filtering-search-prose', markdownPath: '/docs/filtering-search.md' },
      {
        kind: 'example',
        id: 'filtering-search',
        title: 'Consumer-owned search',
        description: 'A product-owned search input patches table state. The library does not ship a search box.',
        component: Search,
        snippets: filteringSnippets
      }
    ],
    related: [
      { label: 'Data lifecycle', path: '/docs/data-lifecycle' },
      { label: 'Pagination', path: '/docs/pagination' }
    ]
  },
  {
    id: 'pagination',
    contents: [
      { label: 'When to use pagination', path: '#when-to-use-pagination' },
      { label: 'Client pagination', path: '#client-pagination' },
      { label: 'Split controls', path: '#split-page-size-and-pager-controls' },
      { label: 'Manual pagination', path: '#manual-pagination' },
      { label: 'Pagination and toolbars', path: '#pagination-and-toolbars' },
      { label: 'Live example and code', path: '#docs-example-pagination-title' }
    ],
    blocks: [
      { kind: 'markdown', id: 'pagination-prose', markdownPath: '/docs/pagination.md' },
      {
        kind: 'example',
        id: 'pagination',
        title: 'Client and manual pagination',
        description:
          'Try each pager independently. Code includes both tables and the shared data file one directory above the component.',
        component: Pagination,
        snippets: paginationSnippets
      }
    ],
    related: [
      { label: 'State', path: '/docs/state' },
      { label: 'Data lifecycle', path: '/docs/data-lifecycle' }
    ]
  },
  {
    id: 'virtualization',
    contents: [
      { label: 'When to use it', path: '#when-to-use-virtualization' },
      { label: 'Basic wiring', path: '#basic-wiring' },
      { label: 'Fixed row height', path: '#fixed-row-height-contract' },
      { label: 'Wide tables', path: '#wide-tables' },
      { label: 'Composition', path: '#composition' },
      { label: 'Sub-header group rows', path: '#sub-header-group-rows' },
      { label: 'Reacting to the window', path: '#reacting-to-the-mounted-window' },
      { label: 'Remote windowing', path: '#remote-windowing' },
      { label: 'Accessibility', path: '#accessibility-and-keyboard' },
      { label: 'Limitations', path: '#limitations' }
    ],
    blocks: [
      { kind: 'markdown', id: 'virtualization-prose', markdownPath: '/docs/virtualization.md' },
      {
        kind: 'example',
        id: 'virtualization',
        title: 'Ten thousand virtualized rows',
        description:
          'A fixed-height row window keeps the native table, sticky and pinned columns, sub-header group rows, and shared controller behavior.',
        component: Virtualization,
        snippets: virtualizationSnippets
      },
      {
        kind: 'example',
        id: 'virtualization-wide',
        title: 'Ten thousand rows with 53 columns',
        description:
          'Rows draw only the columns in and near the view. The pinned product name stays in every row, and the header stays complete.',
        component: VirtualizationWide,
        snippets: virtualizationWideSnippets
      },
      {
        kind: 'example',
        id: 'virtualization-incremental-fetch',
        title: 'Fetch on approach',
        description:
          'A container that loads the next page from its own (virtualRangeChange) handler. Appending each page keeps the scroll position and mounted window, and the unmoved window emits nothing, so the handler is not re-entered by its own result.',
        component: VirtualizationIncrementalFetch,
        snippets: virtualizationFetchSnippets
      },
      {
        kind: 'example',
        id: 'virtualization-remote-window',
        title: 'Remote windowing',
        description:
          'The scrollbar spans a 250,000-row dataset the table never holds. remoteRowCount and rowWindowOffset place one loaded window inside the remote extent, unfetched slots render the natTableRowPlaceholder template, and replacing the window never moves the scroll position.',
        component: VirtualizationRemoteWindow,
        snippets: virtualizationRemoteWindowSnippets
      }
    ],
    related: [
      { label: 'Pagination', path: '/docs/pagination' },
      { label: 'Sub-header rows', path: '/docs/sub-header-rows' },
      { label: 'Column layout', path: '/docs/column-layout' },
      { label: 'Accessibility', path: '/docs/accessibility' }
    ]
  },
  {
    id: 'column-layout',
    contents: [
      { label: 'Layout responsibilities', path: '#layout-responsibilities' },
      { label: 'Pinning and visibility', path: '#pinning-and-visibility' },
      { label: 'Reordering and resizing', path: '#reordering-and-resizing' },
      { label: 'Horizontal scroll controls', path: '#horizontal-scroll-controls' },
      { label: 'Right-to-left layout', path: '#right-to-left-layout' }
    ],
    blocks: [
      { kind: 'markdown', id: 'column-layout-prose', markdownPath: '/docs/column-layout.md' },
      {
        kind: 'example',
        id: 'column-pinning',
        title: 'Column pinning',
        description: 'Pinning state keeps important columns visible at the left or right boundary.',
        component: Pinning,
        snippets: columnLayoutSnippets
      },
      {
        kind: 'example',
        id: 'column-reordering',
        title: 'Column reordering',
        description:
          'Drag, menu actions, and keyboard shortcuts all update the same column order state. Columns reorder by default when the surface sets [enableReordering]="true"; opt a column out with meta: { reorderable: false }.',
        component: Reordering,
        snippets: columnLayoutSnippets
      },
      {
        kind: 'example',
        id: 'column-resizing',
        title: 'Column resizing',
        description: 'Resizable columns can use fill or fixed width modes with pointer and keyboard input.',
        component: Resizing,
        snippets: columnLayoutSnippets
      },
      {
        kind: 'example',
        id: 'column-visibility',
        title: 'Column visibility',
        description: 'The visibility companion control patches column visibility without owning table data.',
        component: Visibility,
        snippets: columnLayoutSnippets
      },
      {
        kind: 'example',
        id: 'sticky-header',
        title: 'Sticky header',
        description: 'Sticky headers keep column context visible in vertically scrollable table regions.',
        component: StickyHeader,
        snippets: columnLayoutSnippets
      }
    ],
    related: [
      { label: 'Columns', path: '/docs/columns' },
      { label: 'Keyboard interaction', path: '/docs/keyboard-interaction' },
      { label: 'Responsive capabilities', path: '/docs/responsive-capabilities' }
    ]
  },
  {
    id: 'responsive-capabilities',
    contents: [
      { label: 'The computed-columns pattern', path: '#the-computed-columns-pattern' },
      { label: 'Capability opt-out table', path: '#capability-opt-out-table' },
      { label: 'Usage boundary', path: '#usage-boundary' }
    ],
    blocks: [
      { kind: 'markdown', id: 'responsive-capabilities-prose', markdownPath: '/docs/responsive-capabilities.md' },
      {
        kind: 'example',
        id: 'responsive-capabilities',
        title: 'Opt out of capability UI on mobile',
        description:
          'Rebuilding columns in a computed() hides sort, pin, and resize UI on mobile while programmatic sorting stays live.',
        component: Responsive,
        snippets: responsiveSnippets
      }
    ],
    related: [
      { label: 'Sorting', path: '/docs/sorting' },
      { label: 'Column layout', path: '/docs/column-layout' }
    ]
  },
  {
    id: 'list-renderer',
    contents: [
      { label: 'When to use the list', path: '#when-to-use-the-list' },
      { label: 'Composition', path: '#composition' },
      { label: 'Field labels', path: '#field-labels' },
      { label: 'Item templates', path: '#item-templates' },
      { label: 'Shared state and companion controls', path: '#shared-state-and-companion-controls' },
      { label: 'Sub-header rows', path: '#sub-header-rows' },
      { label: 'Selection and activation', path: '#selection-and-activation' },
      { label: 'Item navigation', path: '#item-navigation' },
      { label: 'Data lifecycle', path: '#data-lifecycle' },
      { label: 'Item layout and theming', path: '#item-layout-and-theming' },
      { label: 'Flow item layout', path: '#flow-item-layout' },
      { label: 'Accessibility', path: '#accessibility' },
      { label: 'Limitations', path: '#limitations' }
    ],
    blocks: [
      { kind: 'markdown', id: 'list-renderer-prose', markdownPath: '/docs/list-renderer.md' },
      {
        kind: 'example',
        id: 'list-renderer',
        title: 'One surface, two renderers',
        description: 'Sorting written through the surface state survives swapping between the table and list renderers.',
        component: ListRenderer,
        snippets: listRendererSnippets
      },
      {
        kind: 'example',
        id: 'list-custom-cells',
        title: 'Custom cells and field values',
        description: 'Text, component, and template cells all render through the same flexRender pipeline the table uses.',
        component: ListCustomCells,
        snippets: listCustomCellsSnippets
      },
      {
        kind: 'example',
        id: 'list-item-template',
        title: 'Item template',
        description:
          'A natListItem template replaces the built-in fields with a card; the list keeps the item, activation, and selection.',
        component: ListItemTemplate,
        snippets: listItemTemplateSnippets
      },
      {
        kind: 'example',
        id: 'list-flow-layout',
        title: 'Flow item layout',
        description:
          'itemLayout="flow" keeps fitting fields aligned across items and reflows the line only in the item whose value does not fit its slot.',
        component: ListFlowLayout,
        snippets: listFlowLayoutSnippets
      },
      {
        kind: 'example',
        id: 'list-data-states',
        title: 'Loading, empty, and error items',
        description: 'dataStatus drives the built-in list state items; fetching and retry handling stay consumer-owned.',
        component: ListDataStates,
        snippets: listDataStatesSnippets
      },
      {
        kind: 'example',
        id: 'list-selection',
        title: 'Row selection',
        description: 'The shared selection slice and withNatTableSelectionColumn render a real checkbox per list item.',
        component: ListSelection,
        snippets: listSelectionSnippets
      },
      {
        kind: 'example',
        id: 'list-controls',
        title: 'Companion controls',
        description: 'Pagination and column-visibility companions resolve the list as their controller unchanged.',
        component: ListControls,
        snippets: listControlsSnippets
      }
    ],
    related: [
      { label: 'Composition', path: '/docs/composition' },
      { label: 'State', path: '/docs/state' },
      { label: 'Sub-header rows', path: '/docs/sub-header-rows' },
      { label: 'Theming', path: '/docs/theming' },
      { label: 'Table-to-list gallery', path: '/examples/table-to-list' }
    ]
  },
  {
    id: 'sub-header-rows',
    contents: [
      { label: 'When to use sub-headers', path: '#when-to-use-sub-headers' },
      { label: 'Composition', path: '#composition' },
      { label: 'Sorting semantics', path: '#sorting-semantics' },
      { label: 'Custom group order', path: '#custom-group-order' },
      { label: 'Custom sub-header content', path: '#custom-sub-header-content' },
      { label: 'Pagination and pinned columns', path: '#pagination-and-pinned-columns' },
      { label: 'Accessibility', path: '#accessibility' },
      { label: 'Styling', path: '#styling' }
    ],
    blocks: [
      { kind: 'markdown', id: 'sub-header-rows-prose', markdownPath: '/docs/sub-header-rows.md' },
      {
        kind: 'example',
        id: 'sub-header-rows',
        title: 'Rows grouped by status',
        description:
          'A hidden forced sort keeps groups contiguous in both renderers while user sorting stays visible and applies within groups.',
        component: SubHeaderRows,
        snippets: subHeaderRowsSnippets
      }
    ],
    related: [
      { label: 'Sorting', path: '/docs/sorting' },
      { label: 'List renderer', path: '/docs/list-renderer' },
      { label: 'Theming', path: '/docs/theming' }
    ]
  },
  {
    id: 'row-selection',
    contents: [
      { label: 'When to use selection', path: '#when-to-use-selection' },
      { label: 'Selection state', path: '#selection-state' },
      { label: 'Selection column', path: '#selection-column' },
      { label: 'Single and multiple selection', path: '#single-and-multiple-selection' },
      { label: 'Direct selection checkboxes', path: '#direct-selection-checkboxes' },
      { label: 'Reading selected rows', path: '#reading-selected-rows' },
      { label: 'Bulk actions', path: '#bulk-actions' }
    ],
    blocks: [
      { kind: 'markdown', id: 'row-selection-prose', markdownPath: '/docs/row-selection.md' },
      {
        kind: 'example',
        id: 'row-selection',
        title: 'Row selection and bulk actions',
        description: 'Selection state is keyed by stable row id and can drive app-owned bulk controls.',
        component: Selection,
        snippets: selectionSnippets
      }
    ],
    related: [
      { label: 'State', path: '/docs/state' },
      { label: 'Toolbar and actions', path: '/docs/toolbar-actions' }
    ]
  },
  {
    id: 'toolbar-actions',
    contents: [
      { label: 'Toolbar shell', path: '#toolbar-shell' },
      { label: 'Slot positions', path: '#slot-positions' },
      { label: 'Table actions', path: '#table-actions' },
      { label: 'Keyboard order', path: '#keyboard-order' }
    ],
    blocks: [
      { kind: 'markdown', id: 'toolbar-actions-prose', markdownPath: '/docs/toolbar-actions.md' },
      {
        kind: 'example',
        id: 'toolbar-actions',
        title: 'Toolbar groups and action placement',
        description: 'Toolbar items keep DOM, screen-reader, and roving-keyboard order aligned.',
        component: Toolbar,
        snippets: toolbarSnippets
      }
    ],
    related: [
      { label: 'Export', path: '/docs/export' },
      { label: 'Keyboard interaction', path: '/docs/keyboard-interaction' }
    ]
  },
  {
    id: 'accessibility',
    contents: [
      { label: 'Minimum checklist', path: '#minimum-checklist' },
      { label: 'Names and labels', path: '#table-name' },
      { label: 'Custom cells', path: '#custom-interactive-cells' }
    ],
    blocks: [{ kind: 'markdown', id: 'accessibility-prose', markdownPath: '/docs/accessibility.md' }],
    related: [
      { label: 'Keyboard interaction', path: '/docs/keyboard-interaction' },
      { label: 'Localization', path: '/docs/localization' }
    ]
  },
  {
    id: 'keyboard-interaction',
    contents: [
      { label: 'Grid navigation', path: '#grid-navigation' },
      { label: 'Interactive cells', path: '#interactive-cells' },
      { label: 'Default shortcuts', path: '#default-shortcuts' },
      { label: 'Custom keybindings', path: '#custom-keybindings' }
    ],
    blocks: [
      { kind: 'markdown', id: 'keyboard-interaction-prose', markdownPath: '/docs/keyboard-interaction.md' },
      {
        kind: 'example',
        id: 'keyboard-interaction',
        title: 'Keyboard cell interaction',
        description: 'Grid navigation, interactive controls, and row activation share one keyboard model.',
        component: KeyboardInteraction,
        snippets: keyboardSnippets
      }
    ],
    related: [
      { label: 'Accessibility', path: '/docs/accessibility' },
      { label: 'Column layout', path: '/docs/column-layout' }
    ]
  },
  {
    id: 'theming',
    contents: [
      { label: 'Recommended shape', path: '#recommended-shape' },
      { label: 'Theme scope', path: '#theme-scope' },
      { label: 'Theme example', path: '#docs-example-theme-example-title' },
      { label: 'Tokens', path: '#core-table-tokens' }
    ],
    blocks: [
      { kind: 'markdown', id: 'theming-prose', markdownPath: '/docs/theming.md' },
      {
        kind: 'example',
        id: 'theme-example',
        title: 'Theme example',
        description: 'A scoped consumer theme with a visibly different table treatment and matching token CSS.',
        component: ThemingShowcase,
        snippets: themingSnippets
      }
    ],
    related: [
      { label: 'Accessibility', path: '/docs/accessibility' },
      { label: 'Composition', path: '/docs/composition' }
    ]
  },
  {
    id: 'localization',
    contents: [
      { label: 'Locale providers', path: '#locale-providers' },
      { label: 'Runtime locale changes', path: '#runtime-locale-changes' },
      { label: 'Accessible names', path: '#accessible-names' }
    ],
    blocks: [{ kind: 'markdown', id: 'localization-prose', markdownPath: '/docs/localization.md' }],
    related: [
      { label: 'Accessibility', path: '/docs/accessibility' },
      { label: 'Render metrics', path: '/docs/render-metrics' }
    ]
  },
  {
    id: 'export',
    contents: [
      { label: 'Export button', path: '#export-button' },
      { label: 'Export scope', path: '#export-scope' },
      { label: 'Custom handlers', path: '#custom-export-handler' }
    ],
    blocks: [{ kind: 'markdown', id: 'export-prose', markdownPath: '/docs/export.md' }],
    related: [
      { label: 'Toolbar and actions', path: '/docs/toolbar-actions' },
      { label: 'Columns', path: '/docs/columns' }
    ]
  },
  {
    id: 'render-metrics',
    contents: [
      { label: 'Install', path: '#install' },
      { label: 'Panel and filter', path: '#panel-and-filter' },
      { label: 'Production guidance', path: '#production-guidance' }
    ],
    blocks: [{ kind: 'markdown', id: 'render-metrics-prose', markdownPath: '/docs/render-metrics.md' }],
    related: [
      { label: 'Composition', path: '/docs/composition' },
      { label: 'Filtering and search', path: '/docs/filtering-search' }
    ]
  }
];

const FALLBACK_TOPIC = TOPIC_CONTENT[0];

export const findDocsTopicContent = (topicId: string | undefined): DocsTopicContent => {
  return TOPIC_CONTENT.find((topic) => topic.id === topicId) ?? FALLBACK_TOPIC;
};
