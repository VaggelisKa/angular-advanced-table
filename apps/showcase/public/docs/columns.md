Columns are `ColumnDef<TData>[]` imported from `ng-advanced-table`. Put product-specific rendering in your column definitions and keep table-wide wiring in the surface.

## Basic column shape

Use `accessorKey` for fields and `id` for display or computed columns. Provide `meta.label` for every column.

```ts
import { type ColumnDef } from 'ng-advanced-table';

interface PositionRow {
  id: string;
  symbol: string;
  company: string;
  price: number;
  changePercent: number;
}

readonly columns: ColumnDef<PositionRow>[] = [
  {
    accessorKey: 'symbol',
    header: 'Symbol',
    meta: { label: 'Symbol', rowHeader: true },
  },
  {
    accessorKey: 'company',
    header: 'Company',
    meta: { label: 'Company', cellMaxLines: 2 },
  },
  {
    accessorKey: 'price',
    header: 'Last',
    meta: { label: 'Last', align: 'end' },
    cell: (context) => currency.format(context.getValue<number>()),
  },
];
```

## Column metadata

`NatTableColumnMeta` adds table-specific behavior to `columnDef.meta`.

| Field               | Use it for                                                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`             | Stable human-readable label for announcements and companion UI                                                                                                                                                                                          |
| `hiddenHeaderLabel` | Screen-reader-only header text for compact utility columns                                                                                                                                                                                              |
| `align`             | `'start'` or `'end'` header and body alignment                                                                                                                                                                                                          |
| `rowHeader`         | Marks body cells in the column as row headers                                                                                                                                                                                                           |
| `reorderable`       | Per-column reordering override; `false` blocks grabbing/moving this column, while `true` opts it into reordering (drag, keyboard, menu) when the surface is off. Menu moves also need `enableColumnReorderActions: true` on `withNatTableHeaderActions` |
| `rowActivation`     | Set `false` to exclude this column's body cells from row activation; see [Row activation](#row-activation)                                                                                                                                              |
| `cellTone`          | Semantic tone class for positive, negative, neutral, or warning cells                                                                                                                                                                                   |
| `cellHeight`        | Fixed body-cell height for this column                                                                                                                                                                                                                  |
| `cellMaxLines`      | Body-cell line clamp; defaults to `2`, use `Infinity` to disable; see [Line limits](#line-limits)                                                                                                                                                       |
| `headerSize`        | Header-only width                                                                                                                                                                                                                                       |
| `headerMinSize`     | Header-only minimum width                                                                                                                                                                                                                               |
| `headerMaxSize`     | Header-only maximum width                                                                                                                                                                                                                               |
| `export`            | Export participation, header, and value mapping                                                                                                                                                                                                         |
| `headerActions`     | With `withNatTableHeaderActions` from `ng-advanced-table/components`: `false` keeps the original header, or an object overrides the helper options for this column; see [Custom sort indicators](/docs/sorting#custom-sort-indicators)                  |

```ts
import type { NatTableColumnMeta } from 'ng-advanced-table';

type PositionColumnMeta = NatTableColumnMeta<PositionRow>;

const priceMeta: PositionColumnMeta = {
  label: 'Last',
  align: 'end',
  cellTone: (context) => {
    const change = context.row.original.changePercent;

    if (change > 0) return 'positive';
    if (change < 0) return 'negative';

    return 'neutral';
  }
};
```

## Sizing

Use `size`, `minSize`, and `maxSize` for body-cell sizing. Header-only sizing lives in metadata.

```ts
readonly columns: ColumnDef<PositionRow>[] = [
  {
    accessorKey: 'symbol',
    header: 'Symbol',
    size: 112,
    minSize: 96,
    meta: {
      label: 'Symbol',
      rowHeader: true,
      headerSize: 132,
    },
  },
  {
    accessorKey: 'company',
    header: 'Company',
    minSize: 180,
    maxSize: 360,
    meta: {
      label: 'Company',
      cellHeight: 64,
      cellMaxLines: 2,
    },
  },
];
```

Configure the table width model on the surface.

```html
<nat-table-surface columnSizingMode="fixed" columnResizeMode="onEnd" [enableColumnResizing]="true">
  <nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />
  <nat-table-scroll-control />
</nat-table-surface>
```

`columnSizingMode="fill"` stretches columns to fill the container. `columnSizingMode="fixed"` treats widths as authoritative and lets the table scroll horizontally. Interactive resizing is off by default. Set `[enableColumnResizing]="true"` on the surface to make every column resizable, and opt a single column out with `enableResizing: false`. With the surface off, a column opts in with `enableResizing: true`. `columnResizeMode="onEnd"` commits after pointer release. `"onChange"` updates during the drag. Pinning, reordering, and horizontal scroll controls are in [Column layout](/docs/column-layout).

## Cell templates

Declare a column's cell markup in the host template with `natTableCell`, keyed by column id. The column definition keeps the data concerns (accessor, sorting, filtering, export, `meta`). The template owns what the cell shows and can use the host component's state and methods directly.

A table that shows your components in templates also opens faster than one that returns them from `cell` callbacks with `flexRenderComponent(...)`. Prefer templates in large tables, most of all in `<nat-table>` with several component columns.

```html
<nat-grid [columns]="columns" [data]="positions()" accessibleName="Open positions">
  <ng-template natTableCell="status" [natTableCellOf]="columns" let-row="row">
    <app-status-badge [status]="row.original.status" (retry)="retry(row.original.id)" />
  </ng-template>
</nat-grid>
```

```ts
import { NatGrid, NatTableCellTemplate } from 'ng-advanced-table';
```

- The column id is the definition's `id`, or its `accessorKey` when no `id` is set. Dots in an `accessorKey` become underscores, so `owner.name` is keyed as `owner_name`. A template whose id matches no column is never rendered and logs a warning in development.
- A projected template wins over the column's `cell`. Remove the template and the column definition renders again, so a shared column file can keep a fallback.
- The template replaces the cell content only. The cell element, alignment, tone, `cellMaxLines`, pinning, and row-activation attributes still come from the column definition and `meta`.
- `<nat-grid>`, `<nat-table>`, and `<nat-list>` all accept it. In a list the template renders as the field's value. Templates are projected per renderer, so a host that swaps renderers declares them inside each one.
- `[natTableCellOf]="columns"` is a typing hint. It types `row` with your row type. With annotated column arrays (`ColumnDef<Position>[]`), `value`, `column`, and `cell` are typed `unknown`, because the annotation erases which column holds which value.

### Typed cell values

Declare the columns with `natTableColumns<Row>()` and `natTableCellOf` also types each template's value. `value`, `column`, and `cell` get that column's value type: the row field for an `accessorKey` (nested keys included), the return type for an `accessorFn`. A wrong binding, or an id that matches no column, then fails to compile.

```ts
import { natTableColumns } from 'ng-advanced-table';

readonly columns = natTableColumns<Position>()([
  { accessorKey: 'symbol', header: 'Symbol' },
  { accessorKey: 'price', header: 'Price' },
  { id: 'notional', accessorFn: (position) => position.price * position.quantity, header: 'Notional' },
]);
```

```html
<ng-template natTableCell="price" [natTableCellOf]="columns" let-cell="cell">
  <!-- cell is NatTableCellRef<Position, number> -->
  <app-amount-cell [cell]="cell" />
</ng-template>
```

- The helper returns the array unchanged at runtime. It names the row type once and keeps each id literal, so `accessorFn` and `cell` callbacks are typed without annotations.
- A value that cannot be inferred, such as a display column without an accessor, is `unknown`, never `any`.
- Columns built with TanStack's `createColumnHelper` still type `row`, but their ids are not literal, so `value` and `cell` stay `unknown`.
- Use the column id TanStack derives: `id`, else the `accessorKey` with dots as underscores (`risk.band` → `risk_band`), else a string `header`.
- A dynamic `[natTableCell]="columnId"` needs a column id type (`NatTableColumnId<typeof columns>`) when the columns are typed this way.

The template context:

| Name        | Value                                                                                 |
| ----------- | ------------------------------------------------------------------------------------- |
| `$implicit` | The cell's accessor value (`let-status`)                                              |
| `value`     | Same as `$implicit`                                                                   |
| `row`       | The row; `row.original` is your row object                                            |
| `column`    | The column                                                                            |
| `cell`      | The cell, for advanced reads                                                          |
| `rowIndex`  | Zero-based row index on the current page; the dataset position under remote windowing |
| `renderer`  | `'table'` or `'list'`                                                                 |
| `table`     | The table instance, for advanced reads                                                |

Interactive controls follow the same rules as component cells: inside `<nat-grid>`, `ngGridCellWidget` works on a control in a projected template, and plain native controls are managed by the cell-interaction keys. A template shared with `<nat-table>` or `<nat-list>` should use plain controls, because `ngGridCellWidget` needs the grid.

## Custom cell components

Use `flexRenderComponent(...)` when the column definition itself should render an Angular component, for example in column files shared between tables. Angular creates each of these components on its own, with its own injector, so a table with many of them opens more slowly than one that shows the same components in [cell templates](#cell-templates).

Keep data loading, mutations, and dialogs in the container; the cell component should emit intent.

```ts
import { Component, input, output } from '@angular/core';
import { GridCellWidget } from '@angular/aria/grid';
import { flexRenderComponent, type ColumnDef } from 'ng-advanced-table';

@Component({
  selector: 'app-position-actions-cell',
  imports: [GridCellWidget],
  template: `
    <button
      type="button"
      ngGridCellWidget
      [attr.aria-label]="'Open actions for ' + symbol()"
      (click)="opened.emit()"
    >
      Actions
    </button>
  `,
})
export class PositionActionsCell {
  readonly symbol = input.required<string>();
  readonly opened = output<void>();
}

readonly columns: ColumnDef<PositionRow>[] = [
  {
    accessorKey: 'symbol',
    header: 'Symbol',
    meta: { label: 'Symbol', rowHeader: true },
  },
  {
    id: 'actions',
    header: 'Actions',
    enableSorting: false,
    enableGlobalFilter: false,
    enableHiding: false,
    meta: {
      label: 'Actions',
      hiddenHeaderLabel: 'Row actions',
      align: 'end',
      cellMaxLines: Infinity,
    },
    cell: (context) =>
      flexRenderComponent(PositionActionsCell, {
        inputs: { symbol: context.row.original.symbol },
        outputs: { opened: () => this.openActions(context.row.original.id) },
      }),
  },
];
```

Put `ngGridCellWidget` on the real focusable element. If a design-system component renders the button internally, apply the widget marker inside that component.

## Line limits

Body cells cut their text after two lines. Set `cellMaxLines` to another number for a column, or to `Infinity` to let its rows grow with the text.

The limit needs an extra element around the text of every cell. When every column of a `NatTable`, hidden ones included, uses `Infinity`, rows that show only text leave that element out and render faster. A large table with short values that never wrap is a good candidate:

```ts
const columns: ColumnDef<Position>[] = definitions.map((column) => ({
  ...column,
  meta: { ...column.meta, cellMaxLines: Infinity }
}));
```

The element is private and can be missing from one row and present in the next, so do not target `.data-cell-content` in CSS or tests. Style the cell through `meta` and theme tokens, and find it in tests by `data-testid="nat-table-cell-<column id>"`.

## Row activation

Use `(rowActivate)` for row-level navigation or primary actions. It fires on a primary click or `Enter` / `Space`, but ignores activations that start inside interactive descendants.

```html
<nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" (rowActivate)="openPosition($event.rowData.id)" />
```

```ts
protected openPosition(positionId: string): void {
  this.router.navigate(['/positions', positionId]);
}
```

Keep cell-level buttons, links, menus, and inputs independent. They should emit their own outputs and should not depend on row activation.

### Opting a column out of row activation

The interactive-descendant guard only covers the control itself. The cell padding around a small action button is still part of the row target, so a click that misses the button by a few pixels navigates away. WCAG 2.5.8 (Target Size, AA) also requires a 24 × 24 CSS px target or that much clearance from other targets, and the surrounding row counts as another target. Set `meta.rowActivation: false` on such columns so the whole cell is excluded:

```ts
{
  id: 'actions',
  header: 'Actions',
  meta: { label: 'Actions', hiddenHeaderLabel: 'Row actions', rowActivation: false },
  cell: (context) => flexRenderComponent(PositionActionsCell, { inputs: { symbol: context.row.original.symbol } }),
}
```

Clicks and Enter / Space that start anywhere inside that cell no longer emit `rowActivate`. Every other cell in the row still does. The renderer stamps `data-nat-row-activation="false"` on the cell, and you can place that attribute on any element inside a cell template for a finer opt-out. `NatTable` stamps it too. `NatList` honors the flag on its fields for pointer clicks. Keyboard focus in a list sits on the whole item, so Enter/Space keep activating until every visible column opts out, at which point the item stops activating entirely. See [List renderer](/docs/list-renderer).

## Export metadata

Accessor columns export by default. Display columns opt out unless `meta.export.enabled` is set. Use `meta.export` when exported data should differ from rendered text. CSV scope, handlers, and `provideNatTableExport(...)` are in [Export](/docs/export).

```ts
{
  accessorKey: 'price',
  header: 'Last',
  meta: {
    label: 'Last',
    align: 'end',
    export: {
      header: 'Last price',
      value: ({ value }) => Number(value),
    },
  },
  cell: (context) => currency.format(context.getValue<number>()),
}
```

## Common mistakes

- Do not omit `meta.label` because the visible `header` happens to be a string today.
- Do not rely on namespaced positional fallback ids for interactive tables.
- Do not make clickable `<div>` or `<span>` content inside cells; use real controls.
- Do not add fake header rows to customize sorting; use `withNatTableHeaderActions(..., { sortIndicator })`.
- Do not leave resizing enabled on columns where it is not useful; the surface enables it for all columns, so opt individual ones out with `enableResizing: false`.
- Do not move workflow state such as filters, dialogs, or mutations into cell components.
