Search copy, matching rules, filter menus, and request timing are product concerns. Use consumer-owned controls that patch table state. The library does not ship a generic search box.

## Search is app-owned

Build the input in your app. Inject `NatTableService`, register search while the component is alive, and patch `globalFilter`. Domain filters should usually be app-owned too, because their labels, options, counts, and fetch behavior are product-specific.

## Search control

Register search with `NatTableService.registerSearch()` so `globalFilter` actually filters rows. Without a registered search control, the table keeps your `globalFilter` value in emitted state but does not apply it to rows.

```ts
import { Component, DestroyRef, computed, inject, input } from '@angular/core';
import { NatTableService, type PaginationState, type RowData } from 'ng-advanced-table';
import { NatToolbarItem } from 'ng-advanced-table/components';

@Component({
  selector: 'app-table-search',
  imports: [NatToolbarItem],
  template: `
    <input
      type="search"
      natToolbarItem
      [attr.aria-label]="label()"
      [value]="value()"
      [placeholder]="placeholder()"
      (input)="onInput($event)" />
  `
})
export class TableSearch<TData extends RowData = RowData> {
  readonly label = input('Search table');
  readonly placeholder = input('Type to search...');

  private readonly tableService = inject<NatTableService<TData>>(NatTableService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly controller = computed(() => this.tableService.controller());
  protected readonly value = computed(() => this.controller()?.table.atoms.globalFilter.get() ?? '');

  constructor() {
    this.tableService.registerSearch();
    this.destroyRef.onDestroy(() => this.tableService.unregisterSearch());
  }

  protected onInput(event: Event): void {
    const target = event.target;

    if (!(target instanceof HTMLInputElement) || target.value === this.value()) {
      return;
    }

    this.controller()?.patchState({
      globalFilter: target.value,
      pagination: (current: PaginationState) => ({ ...current, pageIndex: 0 })
    });
  }
}
```

Place it in a toolbar or beside the table.

```html
<nat-table-surface>
  <nat-table-toolbar accessibleName="Table actions">
    <app-table-search label="Search by symbol, company, or desk" />
    <button type="button" natToolbarItem natTableExport exportFileName="positions">Export</button>
  </nat-table-toolbar>

  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

The app owns the input label, placeholder, debounce policy, URL synchronization, analytics, and server requests. Do not rely on placeholder text as the input's only accessible label.

## Global filters

Use `globalFilter` when one input should narrow rows across the table. In client-side filtering it narrows rows only while a search control is registered with `registerSearch()` (see [Search control](#search-control)); with `filtering: 'manual'`, your request applies it. Reset `pagination.pageIndex` when a filter changes so users do not stay on an empty later page.

```ts
this.query.update((query) => ({
  ...query,
  globalFilter: value,
  pagination: { ...(query.pagination ?? { pageIndex: 0, pageSize: 25 }), pageIndex: 0 }
}));
```

## Column filters

Use `columnFilters` when a control targets a specific column. Define the column's filter function near the column definition so the matching rule stays close to the field it interprets.

```ts
import type { ColumnDef, FilterFn } from 'ng-advanced-table';

const statusFilter: FilterFn<PositionRow> = (row, columnId, filterValue) => {
  const selected = (filterValue ?? []) as PositionStatus[];

  if (!selected.length) {
    return true;
  }

  return selected.includes(row.getValue(columnId) as PositionStatus);
};

readonly columns: ColumnDef<PositionRow>[] = [
  {
    accessorKey: 'status',
    header: 'Status',
    filterFn: statusFilter,
    meta: { label: 'Status' },
  },
];
```

```ts
protected updateStatusFilter(statuses: readonly PositionStatus[]): void {
  this.query.update((query) => {
    const columnFilters = (query.columnFilters ?? []).filter((filter) => filter.id !== 'status');

    if (statuses.length > 0) {
      columnFilters.push({ id: 'status', value: statuses });
    }

    return {
      ...query,
      columnFilters,
      pagination: { ...(query.pagination ?? { pageIndex: 0, pageSize: 25 }), pageIndex: 0 },
    };
  });
}
```

Keep the filter controls accessible as normal application controls. Use button groups, checkboxes, menus, or segmented controls according to the product interaction, then update table state from those controls.

## Manual data handling

When filtering happens outside the table, set filtering to manual mode and pass already-filtered rows into `NatTable`. The external pipeline may be a backend, local cache, worker, or store. Full mixed-mode examples are in [Manual data handling](/docs/state#manual-data-handling).

```html
<nat-table-surface [mode]="{ filtering: 'manual', pagination: 'manual' }" [(query)]="query">
  <nat-table [data]="rows()" [columns]="columns" accessibleName="Filtered results" />
</nat-table-surface>
```
