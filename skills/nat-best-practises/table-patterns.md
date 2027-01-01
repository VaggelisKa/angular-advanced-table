# Table Patterns

## Entry Points

- `ng-advanced-table`: `NatGrid`, `NatTableService`, `ColumnDef`, TanStack state types, `NatTableQueryState`, `NatTableViewState`, `NatTableUserState`, `NatTableDataStatus`, `NAT_TABLE_DATA_STATUS`, template directives, keybinding helpers.
- `ng-advanced-table/components`: `NatTableSurface`, pagination controls, column visibility, scroll controls, toolbar primitives, header actions, row selection column, export directive, `provideNatTableExport`.
- `ng-advanced-table/render-metrics`: `NatTableRenderMetricsStore`, `NatRenderMetricsFilter`, `NatRenderMetricsPanel`, `withRenderMetricsColumn`.
- `ng-advanced-table/locale`: `provideNatTableLocales`, `provideNatTableControlsLocales`, `provideNatTableRenderMetricsLocales`, and locale contract types.
- `ng-advanced-table/virtualization`: `NatTableVirtualize` for opt-in virtualization of rows and columns and remote windowing on `NatGrid`, with `NatTableVirtualizationOptions` and `NatTableVirtualRangeChange`. `NatTableFirstRows` (`natTableFirstRows`) shows the first rows of a large `NatTable` before it draws the rest.

Import forwarded table types and helpers from `ng-advanced-table`. Do not import from deep source paths.

## Table Contract

Before coding, identify:

- The row type and stable row id.
- Columns, labels, row header column, custom cells, and export needs.
- Which state slices are controlled: sorting, global filter, column filters, visibility, order, pinning, sizing, row selection, or pagination.
- Whether data is client-side or manual/server-owned.
- Loading, empty, error, and retry UI.

## Basic Controlled Table

```ts
import { signal } from '@angular/core';
import type { ColumnDef, NatTableQueryState } from 'ng-advanced-table';
import { withNatTableHeaderActions } from 'ng-advanced-table/components';

type PositionRow = {
  readonly id: string;
  readonly title: string;
  readonly status: string;
};

readonly query = signal<Partial<NatTableQueryState>>({
  sorting: [{ id: 'title', desc: false }]
});

readonly columns: ColumnDef<PositionRow, unknown>[] = withNatTableHeaderActions([
  {
    accessorKey: 'title',
    header: 'Title',
    meta: { label: 'Title', rowHeader: true }
  },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: { label: 'Status' }
  }
]);
```

```html
<nat-table-surface [(query)]="query">
  <nat-grid [columns]="columns" [data]="rows()" accessibleName="Open positions" />
</nat-table-surface>
```

## Column Rules

- Add `meta.label` to every visible column.
- Set `meta.rowHeader` on the identifying column.
- Add `hiddenHeaderLabel` for icon-only or component headers.
- Use `withNatTableHeaderActions(...)` for bundled sorting, pinning, and move actions.
- Use `withNatTableSelectionColumn(...)` for the bundled selection column.

## Header Actions Composable

Use `withNatTableHeaderActions(...)` to compose header controls with column definitions. Do not add extra header rows, restyle body rows as headers, or rebuild the table header DOM to customize sort icons.

The pattern is:

1. Keep each column's real header in `column.header`.
2. Add `meta.label` for the accessible column name.
3. Apply helpers that add synthetic columns first.
4. Wrap the final columns with `withNatTableHeaderActions(...)`.
5. Pass custom sort icon or badge content through `sortIndicator`.

```ts
import { Component, input } from '@angular/core';
import { flexRenderComponent, type ColumnDef, type NatTableSortIndicatorContext } from 'ng-advanced-table';
import { withNatTableHeaderActions } from 'ng-advanced-table/components';

@Component({
  selector: 'app-sort-indicator',
  template: `
    <span aria-hidden="true" [attr.data-sort-state]="context().sortState || 'none'">
      {{ context().sortState === 'asc' ? 'Asc' : context().sortState === 'desc' ? 'Desc' : 'Sort' }}
    </span>
  `
})
export class SortIndicator {
  readonly context = input.required<NatTableSortIndicatorContext>();
}

const baseColumns: ColumnDef<PositionRow, unknown>[] = [
  {
    accessorKey: 'title',
    header: 'Title',
    meta: { label: 'Title', rowHeader: true }
  }
];

readonly columns = withNatTableHeaderActions(baseColumns, {
  sortIndicator: (context) =>
    flexRenderComponent(SortIndicator, {
      inputs: { context }
    }),
  enableColumnReorderActions: true
});
```

`sortIndicator` content is visual. The generated sort button still owns the click handler, keyboard behavior, accessible name, multi-sort handling, and `aria-sort` state. Use `column.meta.headerActions` for per-column overrides, or set it to `false` for utility/action columns that should keep their original header.

Set `enableSortActions: false` to remove the built-in sort button/indicator for wrapped columns. Programmatic sorting via `NatGrid.patchState({ sorting })` (or `natTable.table.setSorting(...)` on the underlying TanStack instance) and columnDef-level `enableSorting` are unaffected. Defaults to `true`. Override per column with `column.meta.headerActions.enableSortActions`.

The four header controls — sorting, pinning, reordering, resizing — share one model: each is enabled on `<nat-table-surface>` (`[enableSorting]`, `[enablePinning]`, `[enableReordering]`, `[enableColumnResizing]`), and all default **off**. Sorting, pinning, and resizing resolve as `column.<flag> ?? surface.<enabler>`; reordering resolves as `column.meta.reorderable ?? surface.enableReordering`:

- Surface enabler on → every column has the control; opt one out with `enableSorting: false` / `enablePinning: false` / `enableResizing: false` / `meta: { reorderable: false }`.
- Surface enabler off (default) → opt a column in with `enableSorting: true` / `enablePinning: true` / `enableResizing: true` / `meta: { reorderable: true }`.

So a table that should show the sort/pin UI must set `[enableSorting]="true"` / `[enablePinning]="true"` on the surface. `enableSortActions` is separate — it hides only the sort UI while leaving programmatic sorting intact; use it when a column should still be sortable programmatically but without the built-in header button.

## Responsive Capabilities

The table is viewport-agnostic; it has no built-in breakpoint concept. Detect the viewport in the consuming app (`BreakpointObserver`, `matchMedia`, or an app layout service) and rebuild columns inside a `computed()` keyed on that signal.

```ts
import { computed, signal } from '@angular/core';
import type { ColumnDef } from 'ng-advanced-table';
import { withNatTableHeaderActions } from 'ng-advanced-table/components';

readonly isCompact = signal(false); // driven by BreakpointObserver or matchMedia

readonly columns = computed<ColumnDef<PositionRow, unknown>[]>(() =>
  withNatTableHeaderActions(
    [
      {
        accessorKey: 'title',
        header: 'Title',
        meta: { label: 'Title', rowHeader: true }
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: { label: 'Status' }
      }
    ],
    {
      enableSortActions: !this.isCompact(),
      enableColumnPinActions: !this.isCompact()
    }
  )
);
```

The generated sort and menu buttons keep focus when the columns are rebuilt. For your own `cell` and `header` functions that render controls, see [custom-cells.md](custom-cells.md).

Sorting, pinning, and resizing are surface-level: enable them on the surface and toggle them for the compact viewport there, rather than per column. (Pin/sort header UI can also be dropped on mobile via the `enableSortActions`/`enableColumnPinActions` helper options above — use whichever fits.)

```html
<nat-table-surface [enableSorting]="!isCompact()" [enablePinning]="!isCompact()" [enableColumnResizing]="!isCompact()">
  <nat-grid [columns]="columns()" [data]="rows()" accessibleName="Positions" />
</nat-table-surface>
```

With resizing enabled at the surface, every column is resizable by default; opt a specific column out with `enableResizing: false`. Reordering follows the same model — `[enableReordering]="true"` makes columns reorderable by default, and `meta: { reorderable: false }` removes one column's drag, keyboard, and menu move affordances without locking its visual position against neighboring columns.

Never map a mobile/compact opt-out to TanStack table-level `enableSorting`. Setting `enableSorting: false` on the table or a column makes `getCanSort()` return `false`, and `getSortedRowModel` then silently drops programmatic sort state: state writes succeed but rows never sort. Use `enableSortActions: false` instead — it only removes the UI affordance and leaves `enableSorting` and programmatic sorting intact.

## State Rules

- Bind query slices (`sorting`, `globalFilter`, `columnFilters`, `pagination`) with `[(query)]` as `Partial<NatTableQueryState>`, and view slices (`columnVisibility`, `columnOrder`, `columnPinning`, `columnSizing`, `rowSelection`) with `[(state)]` as `Partial<NatTableViewState>`. Each binding ignores the other half's keys.
- Only the slices you set are controlled; spreading the echoed value to change one slice controls only that slice.
- Release one slice by spreading it to `undefined` (`{ ...query, sorting: undefined }`); a released slice keeps its last value and follows the table from there.
- A one-way `[query]` or `[state]` keeps the table on the bound value: a user change is only proposed through `queryChange`/`stateChange` and the per-slice outputs (`sortingChange`, `paginationChange`, ...), so ignoring the output rejects it.
- `initialState` is a one-time seed for any slice, not a live binding.
- Preserve unrelated slices on every update.
- Reset pagination when search or filters change the visible data set.
- Mount the control that applies a slice: a pagination companion for `pagination`, a `registerSearch()` search control for `globalFilter`. Without one, the table keeps the value in emitted state but ignores it for rows.
- Keep server fetching, errors, retries, and query construction in the app.

## Data Lifecycle Rows

Use `dataStatus` (`loading`, `success`, `error`) for the body state rows. The empty row renders on `success` when there are no rows. Project custom state UI into the table.

```html
<nat-grid [columns]="columns" [data]="rows()" [dataStatus]="status()" [error]="error()" accessibleName="Open positions">
  <ng-template natTableLoading>Loading positions</ng-template>
  <ng-template natTableEmpty let-filtered="filtered">
    {{ filtered ? 'No rows match the active filters.' : 'There are no positions.' }}
  </ng-template>
  <ng-template natTableError>Positions could not be loaded</ng-template>
</nat-grid>
```
