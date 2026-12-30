# Custom Cells And Row Actions

Use custom cells for formatting, links, controls, status indicators, menus, and row actions.

## Cell Contract

- Keep the row type explicit and stable.
- Use `ColumnDef<TData, TValue>` from `ng-advanced-table`.
- Put table metadata in `meta`, especially `meta.label`, `meta.rowHeader`, `meta.align`, and export behavior.
- Use simple `cell` callbacks only for pure formatting.
- Show Angular components in a projected `natTableCell` template. Large tables open faster that way than with `flexRenderComponent(...)`, most of all `<nat-table>` with several component columns.
- Use `flexRenderComponent(...)` from `ng-advanced-table` when the column definition itself has to render the component.
- Pass only the row/context data the cell needs.
- Emit events to the host for navigation, dialogs, API calls, and state changes.

## Cell Templates

Prefer a projected `natTableCell` template for Angular components in cells, and for markup that needs the host component's state or methods. Import `NatTableCellTemplate` from `ng-advanced-table`.

```html
<nat-grid [columns]="columns" [data]="invoices()" accessibleName="Invoices">
  <ng-template natTableCell="status" [natTableCellOf]="columns" let-row="row">
    <app-invoice-status [status]="row.original.status" (retry)="retry(row.original.id)" />
  </ng-template>
</nat-grid>
```

- Key the template by column id (`id`, or `accessorKey` when no `id` is set; dots become underscores, `owner.name` → `owner_name`).
- Bind `[natTableCellOf]="columns"` to type the context. Declare columns with `natTableColumns<Row>()([...])` to type `value`, `column`, and `cell` per column, so typed cell components bind without `$any` and unknown ids fail to compile.
- With annotated `ColumnDef<Row>[]` arrays the value is `unknown`; bind typed inputs from `row.original` or switch to `natTableColumns`.
- `withNatTableHeaderActions(...)` returns plain `ColumnDef<Row, unknown>[]`, which drops the literal ids. Pass the wrapped array to `[columns]` but bind `[natTableCellOf]` to the unwrapped `natTableColumns(...)` array; it is a typing hint only.
- Keep accessor, sorting, filtering, export, and `meta` on the column definition; the template only replaces the cell content.
- The template wins over the column's `cell`.
- The same directive works in `<nat-table>` and `<nat-list>`; declare it inside each renderer. Templates there cannot use `ngGridCellWidget`, which needs the `<nat-grid>` grid.
- Use `flexRenderComponent(...)` instead when column definitions that render components are shared across screens.

## List Item Templates

Use a projected `natListItem` template when a `<nat-list>` item should be a custom card instead of labelled fields. Import `NatListItemTemplate` and `NatListItemLabel` from `ng-advanced-table`.

```html
<nat-list [columns]="columns" [data]="invoices()" accessibleName="Invoices" enableRowActivation (rowActivate)="open($event.rowData)">
  <ng-template natListItem [natListItemOf]="columns" let-invoice>
    <app-invoice-card [invoice]="invoice">
      <span natListItemLabel>{{ invoice.number }}</span>
    </app-invoice-card>
  </ng-template>
</nat-list>
```

- The template replaces the fields, labels, and field layout; the list keeps the item element, selection, navigation, and activation.
- Mark the identifying element with `natListItemLabel` whenever `enableRowActivation` is on.
- Column visibility and order do not apply inside the template; read `visibleColumnIds` from the context when they should.
- To change one field only, use a `natTableCell` template and keep the built-in item.

## Pure Formatting Cells

Use simple callbacks for pure formatting.

```ts
readonly columns: ColumnDef<InvoiceRow, unknown>[] = [
  {
    accessorKey: 'amount',
    header: 'Amount',
    meta: { label: 'Amount', align: 'end' },
    cell: (context) => currencyFormatter.format(context.getValue<number>())
  }
];
```

## Angular Cell Components

Use `flexRenderComponent` when a shared column definition has to render an Angular component itself. Import it from `ng-advanced-table`. Otherwise prefer a cell template.

```ts
import { type ColumnDef, flexRenderComponent } from 'ng-advanced-table';

readonly columns: ColumnDef<InvoiceRow, unknown>[] = [
  {
    accessorKey: 'customer',
    header: 'Customer',
    meta: { label: 'Customer', rowHeader: true },
    cell: (context) =>
      flexRenderComponent(InvoiceCustomerCell, {
        inputs: {
          invoice: context.row.original,
          value: context.getValue<string>()
        },
        outputs: {
          opened: () => this.openInvoice(context.row.original.id)
        }
      })
  }
];
```

The component receives row data and emits events. The host updates rows and table state.

The component stays while its row, column, component class and `key` stay the same, also when the app rebuilds its columns. It gets the new inputs and outputs. To start over with a new component, for example after other `bindings`, pass another `key`.

```ts
readonly invoice = input.required<InvoiceRow>();
readonly value = input.required<string>();

readonly opened = output<void>();
```

```html
<button type="button" (click)="opened.emit()">Open {{ invoice().customerName }}</button>
```

## Row Actions

- Keep per-row actions in a custom cell only when the action is tied to that row.
- Keep bulk actions in a consumer toolbar, not repeated in every row.
- Include stable row identity in emitted events.
- If an action removes rows, clear or reconcile stale `rowSelection` ids.
- If an action changes filtering, sorting, or pagination, patch the relevant `NatTableQueryState` slice and preserve unrelated slices.
- For icon-only or menu actions, apply the naming and keyboard rules in [accessibility.md](accessibility.md).

## State Updates

- Patch table state from the host, not from pure column helper code.
- For row deletion, remove data by stable row id and clear affected row selection entries.
- For inline edits, update product state first, then pass the new rows back to the table.
- For actions that change filtering or sorting, patch the relevant `NatTableQueryState` slice and preserve unrelated slices.
