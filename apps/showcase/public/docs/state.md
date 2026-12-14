The table can own all of its state, or your app can control only the slices it cares about. `NatTableSurface` splits controlled state into two two-way bindings:

- `[(query)]` takes the **query slices** (`NatTableQueryState`): the slices that decide which rows come back.
- `[(state)]` takes the **view slices** (`NatTableViewState`): the slices that only change how those rows are shown.

The split keeps data requests honest. A server request or an Angular `resource` with `params: () => this.query()` refetches only when sorting, search, filters, or the page change; resizing, reordering, pinning, hiding a column, or selecting a row never triggers a refetch.

The most important rule is simple: a slice is controlled only when its property is present in the binding that owns it. Omitted slices stay internal, and each binding reads only its own keys, so a `sorting` passed through `[state]` is ignored.

## State slices

`NatTableUserState` contains the serializable view state exposed by the table and companion surface. It is `NatTableQueryState` plus `NatTableViewState`.

| Slice              | Binding     | Use it for                                                                            |
| ------------------ | ----------- | ------------------------------------------------------------------------------------- |
| `sorting`          | `[(query)]` | Active sort entries                                                                   |
| `globalFilter`     | `[(query)]` | Current global search query                                                           |
| `columnFilters`    | `[(query)]` | Column-specific filters keyed by column id                                            |
| `pagination`       | `[(query)]` | `pageIndex` and `pageSize`                                                            |
| `columnVisibility` | `[(state)]` | Hideable column visibility map                                                        |
| `columnOrder`      | `[(state)]` | Leaf-column order                                                                     |
| `columnPinning`    | `[(state)]` | Pinned column ids in the `start` and `end` zones                                      |
| `columnSizing`     | `[(state)]` | Resized column widths in pixels                                                       |
| `rowSelection`     | `[(state)]` | Selected row ids keyed by `getRowId`, `row.id`, or the namespaced positional fallback |

The `pagination` slice always exists in emitted query state. Pagination affects rendered rows only when pagination is enabled by a pagination companion control or a table setup that registers pagination.

`globalFilter` works the same way. It filters rows only while a search control is registered with `NatTableService.registerSearch()`. Without one, the table ignores the filter for rows but keeps your value in emitted state, so a `[(query)]` binding never has its `globalFilter` cleared.

## Start uncontrolled

Most tables should start uncontrolled. Pass `[initialState]` for defaults and let the table manage updates internally. Uncontrolled state lives in the surface, not in the renderer, so swapping `<nat-table>` for `<nat-list>` inside one surface keeps it. `initialState` accepts any slice from either half.

```ts
readonly initialState: Partial<NatTableUserState> = {
  pagination: { pageIndex: 0, pageSize: 25 },
  sorting: [{ id: 'symbol', desc: false }],
  columnPinning: { start: ['symbol'], end: [] },
};
```

```html
<nat-table-surface [initialState]="initialState">
  <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />

  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

`initialState` is read as a seed. It is not a live binding for later resets. If a slice is also present in `[query]` or `[state]`, the controlled value wins.

## Own one slice

When your application needs to persist, synchronize, or inspect one state slice, control only that slice and listen to the matching granular output.

```ts
import { Component, computed, signal } from '@angular/core';
import type { NatTableQueryState, SortingState } from 'ng-advanced-table';

export class PositionsTable {
  readonly sorting = signal<SortingState>([]);

  readonly query = computed<Partial<NatTableQueryState>>(() => ({
    sorting: this.sorting()
  }));

  protected onSortingChange(sorting: SortingState): void {
    this.sorting.set(sorting);
  }
}
```

```html
<nat-table-surface [query]="query()" (sortingChange)="onSortingChange($event)">
  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

This keeps sorting controlled and leaves filters, pagination, pinning, sizing, order, visibility, and selection internal. With a one-way `[query]` binding the table stays on the value you bind: a sort the user requests is only a proposal in `sortingChange`, and it applies once you bind it. Ignore the output to reject it.

## Own multiple slices

Use one signal per half when several slices belong to the same workflow, such as URL persistence or a saved table view.

```ts
readonly query = signal<Partial<NatTableQueryState>>({
  sorting: [{ id: 'symbol', desc: false }],
  pagination: { pageIndex: 0, pageSize: 25 },
});

readonly view = signal<Partial<NatTableViewState>>({
  columnVisibility: { desk: true, exchange: false },
});
```

```html
<nat-table-surface [(query)]="query" [(state)]="view">
  <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />
  <nat-table-column-visibility />
  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

The surface writes each half back only when one of that half's slices changed, and keeps your current value for every slice in it that did not change: `(queryChange)` carries only query slices and `(stateChange)` only view slices. Granular outputs (`sortingChange`, `paginationChange`, `columnVisibilityChange`, ...) are still available when you control known slices one way.

Only the slices you set yourself are controlled. The value the surface writes back does not turn the other slices into controlled ones, and neither does spreading it to change one slice (`query.update((query) => ({ ...query, sorting }))`): only `sorting` becomes controlled, while the slices carried over unchanged keep following the table. Release one slice by spreading it to `undefined` (`query.update((query) => ({ ...query, sorting: undefined }))`); the other slices keep their status. A new object that is not a spread of the written-back value controls every slice it defines, so `query.set({})` releases them all. A released slice keeps its last controlled value and follows the table from there.

## Snapshots

`(queryChange)` and `(stateChange)` are useful for telemetry, local storage, or "save current view" commands without controlling anything.

```ts
readonly latestQuery = signal<Partial<NatTableQueryState> | null>(null);
readonly latestView = signal<Partial<NatTableViewState> | null>(null);
```

```html
<nat-table-surface (queryChange)="latestQuery.set($event)" (stateChange)="latestView.set($event)">
  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

## URL persistence

For URL-backed views, store only the slices that should survive reloads. These are usually query slices; keep volatile view slices such as `columnSizing` or `rowSelection` out unless the product needs them.

```ts
readonly queryFromUrl = signal<Partial<NatTableQueryState>>({
  sorting: [{ id: 'price', desc: true }],
  pagination: { pageIndex: 0, pageSize: 50 },
});

protected onSortingChange(sorting: SortingState): void {
  this.queryFromUrl.update((query) => ({ ...query, sorting, pagination: firstPage(query) }));
  this.writeUrl();
}

protected onPaginationChange(pagination: PaginationState): void {
  this.queryFromUrl.update((query) => ({ ...query, pagination }));
  this.writeUrl();
}

private writeUrl(): void {
  const query = this.queryFromUrl();
  // Serialize only the slices that are part of the route contract.
}

function firstPage(query: Partial<NatTableQueryState>): PaginationState {
  const pagination = query.pagination ?? { pageIndex: 0, pageSize: 25 };

  return { ...pagination, pageIndex: 0 };
}
```

```html
<nat-table-surface [query]="queryFromUrl()" (sortingChange)="onSortingChange($event)" (paginationChange)="onPaginationChange($event)">
  <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />
  <nat-table [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

Filter changes made through the table's own filter APIs reset `pagination.pageIndex` to `0`. Values you set through `patchState()` or a bound `[query]` do not, so reset the page yourself when you change filters and pagination together.

## Manual data handling

Use manual mode when your app owns sorting, filtering, or pagination outside the table. Bind the query slices with `[(query)]` and let an Angular `resource` load rows from them. The resource refetches only when sorting, search, filters, or the page change. View changes such as resizing or selection never reach it.

```html
<nat-table-surface
  [mode]="{ pagination: 'manual', sorting: 'manual', filtering: 'manual' }"
  [manualPageCount]="pageCount()"
  [(query)]="query">
  <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />
  <nat-table [data]="rows()" [columns]="columns" [dataStatus]="status()" [error]="page.error()" accessibleName="Manual positions" />
</nat-table-surface>
```

```ts
import { computed, resource, signal } from '@angular/core';
import { NAT_TABLE_DATA_STATUS, type NatTableDataStatus, type NatTableQueryState } from 'ng-advanced-table';

readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 0, pageSize: 25 } });

readonly page = resource({
  params: () => this.query(),
  loader: ({ params, abortSignal }) => {
    const pagination = params.pagination ?? { pageIndex: 0, pageSize: 25 };

    return this.positionsApi.list(
      {
        pageIndex: pagination.pageIndex,
        pageSize: pagination.pageSize,
        sorting: params.sorting ?? [],
        globalFilter: params.globalFilter ?? '',
        columnFilters: params.columnFilters ?? [],
      },
      { signal: abortSignal },
    );
  },
});

readonly rows = computed(() => (this.page.hasValue() ? this.page.value().rows : []));
readonly pageCount = computed(() => (this.page.hasValue() ? this.page.value().pageCount : undefined));
readonly status = computed<NatTableDataStatus>(() => {
  if (this.page.error()) return NAT_TABLE_DATA_STATUS.error;
  return this.page.isLoading() ? NAT_TABLE_DATA_STATUS.loading : NAT_TABLE_DATA_STATUS.success;
});
```

`resource` aborts the previous request through `abortSignal` when a newer query arrives, so stale responses never overwrite fresh ones.

You can also mix modes. `{ pagination: 'manual', sorting: 'auto' }` prepares pages externally while sorting the rows currently held by the client.

Loading, empty, and error rows for this pipeline are in [Data lifecycle](/docs/data-lifecycle).

## Stable row IDs

Rows with a string or number `id` property get stable ids automatically.

```ts
interface PositionRow {
  id: string;
  symbol: string;
}
```

Provide `getRowId` when the stable id lives under another property, is composite, or needs parent-aware nested row keys.

```ts
interface PositionRow {
  accountId: string;
  positionId: string;
  symbol: string;
}

readonly getRowId = (row: PositionRow) => `${row.accountId}:${row.positionId}`;
```

Without stable IDs, the table falls back to namespaced row positions. Selection, row activation, and per-row instrumentation can then follow indexes instead of the underlying data after sorting, filtering, paging, or refreshes.
