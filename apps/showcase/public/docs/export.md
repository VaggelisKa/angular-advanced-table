Table Data Export is an optional Table Action from `ng-advanced-table/components`. Add `natTableExport` to an interactive host element and place it wherever the command belongs.

## Export button

```html
<button type="button" natTableExport exportFileName="services">Export CSV</button>
```

Inside `<nat-table-toolbar>`, also add `natToolbarItem` so the button joins the toolbar's keyboard navigation; outside a toolbar, leave it off. The directive resolves the table controller from the surrounding surface. It sets busy and disabled state while exporting and downloads a CSV by default.

Two companions accept an explicit `[for]` controller: `NatTableToolbar` and `NatTableExport`. Use `[for]` when the button sits outside `NatTableSurface`. See [Detached controls](/docs/composition#detached-controls).

## Export scope

The default CSV export uses all rows currently held by the client table, visible exportable leaf columns in current column order, and `meta.export` overrides for headers, inclusion, and values.

It does not export all records that may exist in an external data source. Use a custom Export Handler when export scope must include remote records, selected rows, audit logging, or a server-generated file.

Under remote windowing, export covers the loaded window only. Fetching the rest of the dataset stays a consumer concern. See [Remote windowing](/docs/virtualization#remote-windowing).

## Column export metadata

Accessor columns export by default. Display columns opt out unless `meta.export.enabled` is set. Use `meta.export` when exported data should differ from rendered cell text.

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

Disable export for columns that are useful only on screen:

```ts
{
  id: 'actions',
  header: 'Actions',
  enableSorting: false,
  enableGlobalFilter: false,
  meta: {
    label: 'Actions',
    export: { enabled: false },
  },
  cell: (context) => renderActions(context.row.original),
}
```

## Custom export handler

Provide a per-button handler when one export action needs custom behavior, or `provideNatTableExport(...)` when every export button should use the same application service.

Handlers can call `context.getData()` for normalized export data or `context.exportCsv()` to delegate back to the built-in CSV handler.

```ts
import type { NatTableExportHandler } from 'ng-advanced-table/components';

readonly exportHandler: NatTableExportHandler<PositionRow> = async (context) => {
  const data = context.getData();
  await this.exportApi.createFile(data);
};
```

```html
<button type="button" natTableExport [exportHandler]="exportHandler" exportFileName="positions">Export</button>
```
