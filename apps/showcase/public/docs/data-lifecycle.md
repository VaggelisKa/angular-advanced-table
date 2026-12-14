`NatTable` owns how loading, empty, and error states appear inside the table body. Your app owns data fetching, retry handling, request cancellation, error classification, and Manual Data Handling.

## State model

Use `dataStatus` to tell the table whether rows are loading, errored, or available.

| `dataStatus` | Rows          | Rendered body state                                               |
| ------------ | ------------- | ----------------------------------------------------------------- |
| `'loading'`  | `[]`          | Loading row                                                       |
| `'loading'`  | existing rows | Existing rows remain visible and the grid gets `aria-busy="true"` |
| `'error'`    | any rows      | Error row                                                         |
| `'success'`  | `[]`          | Empty row                                                         |
| `'success'`  | rows          | Data rows                                                         |

The default status is `'success'`.

## Basic fetching

Keep request state in the consuming component and pass it to the table.

```ts
import { Component, signal } from '@angular/core';
import {
  NAT_TABLE_DATA_STATUS,
  NatTable,
  NatTableEmptyTemplate,
  NatTableErrorTemplate,
  NatTableLoadingTemplate,
  type NatTableDataStatus
} from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

@Component({
  selector: 'app-positions-table',
  imports: [NatTable, NatTableSurface, NatTableLoadingTemplate, NatTableEmptyTemplate, NatTableErrorTemplate],
  templateUrl: './positions-table.html'
})
export class PositionsTable {
  readonly rows = signal<readonly PositionRow[]>([]);
  readonly status = signal<NatTableDataStatus>(NAT_TABLE_DATA_STATUS.loading);
  readonly error = signal<unknown>(null);

  load(): void {
    this.status.set(NAT_TABLE_DATA_STATUS.loading);
    this.error.set(null);

    this.positionsApi.list().subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.status.set(NAT_TABLE_DATA_STATUS.success);
      },
      error: (error: unknown) => {
        this.error.set(error);
        this.status.set(NAT_TABLE_DATA_STATUS.error);
      }
    });
  }
}
```

```html
<nat-table-surface>
  <nat-table [data]="rows()" [columns]="columns" [dataStatus]="status()" [error]="error()" accessibleName="Open positions">
    <ng-template natTableLoading>
      <strong>Loading positions</strong>
      <span>Fetching the latest open positions.</span>
    </ng-template>

    <ng-template natTableEmpty let-filtered="filtered">
      <strong>No positions found</strong>
      <span> {{ filtered ? 'No rows match the active filters.' : 'There are no open positions.' }} </span>
    </ng-template>

    <ng-template natTableError let-error>
      <strong>Positions unavailable</strong>
      <span>{{ formatError(error) }}</span>
      <button type="button" (click)="load()">Retry</button>
    </ng-template>
  </nat-table>
</nat-table-surface>
```

Focusable controls inside state templates are managed by the table. Use normal buttons, links, and inputs.

State template content is placed in a centered flex column that fills the visible table width, so projected rich content (illustrations, custom elements, block or flex layouts) lays out with a resolvable width. Reserve vertical space with `--nat-table-state-min-height` (defaults to `--nat-table-min-height`, else `0`) so the state row does not collapse when the table has no data.

## Background refresh

When refreshing existing data, keep the rows visible and set `dataStatus="loading"`.

```ts
refresh(): void {
  this.status.set(NAT_TABLE_DATA_STATUS.loading);

  this.positionsApi.list().subscribe({
    next: (rows) => {
      this.rows.set(rows);
      this.status.set(NAT_TABLE_DATA_STATUS.success);
    },
    error: (error: unknown) => {
      this.error.set(error);
      this.status.set(NAT_TABLE_DATA_STATUS.error);
    },
  });
}
```

If `rows()` still contains data while the status is loading, the table keeps the data rows visible and marks the grid busy. This avoids an empty loading row for background refreshes.

## Empty state

An empty row is derived from `dataStatus="success"` plus no visible rows. Use the `filtered` template context to distinguish "no data" from "filters removed all rows".

```html
<ng-template natTableEmpty let-filtered="filtered" let-totalRowsValue="totalRowsValue">
  @if (filtered) {
  <strong>No matching positions</strong>
  <span>Clear search or filters to show {{ totalRowsValue }} total rows.</span>
  } @else {
  <strong>No positions yet</strong>
  <span>Create a position to populate this table.</span>
  }
</ng-template>
```

## Error state

Pass the raw error through `[error]` only if the template or logging flow needs it. The visible message should be product copy, not raw exception text.

```ts
protected formatError(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 403) {
    return 'You do not have access to this portfolio.';
  }

  return 'The request failed. Try again.';
}
```

```html
<ng-template natTableError let-error>
  <strong>Portfolio unavailable</strong>
  <span>{{ formatError(error) }}</span>
  <button type="button" (click)="load()">Retry</button>
</ng-template>
```

Keep retry and error classification in the container. The table should not know about HTTP status codes, permissions, or business-specific recovery flows.

## Manual data handling

Use manual modes when your app owns pagination, sorting, or filtering outside the table. Bind the query slices with `[(query)]`. Your component loads rows from them and passes back the current page or row set; view changes such as resizing or selection never change the query. The `mode` input, mixed auto/manual slices, and a full fetch example are in [Manual data handling](/docs/state#manual-data-handling).

Pair that pipeline with `dataStatus` so loading, empty, and error still render as table body rows. Cancel or ignore stale requests when a newer table state arrives. Keep that policy in the container or data service.

## Practical rules

- Keep `dataStatus` as the table-owned switch for body state rows.
- Keep fetching, retries, stale request handling, and error classification outside the table.
- Use loading with existing rows for background refreshes.
- Use `natTableEmpty` for both no-data and filtered-empty messages.
- Reset `pageIndex` when a user changes global search or column filters.
- Use rows with stable string or number `id` values, or provide `getRowId` when identity is custom.
