---
ng-advanced-table: minor
---

`ng-template[natTableCell]` types its context per column. Declare the columns with the new `natTableColumns<Row>()([...])` helper and bind them through `[natTableCellOf]`: `value`, `column`, and `cell` get that column's value type (the row field for an `accessorKey`, nested keys included, or the `accessorFn` return type), and an id that matches no column fails to compile. The helper returns the array unchanged at runtime, names the row type once, and keeps ids literal, so `accessorFn` and `cell` callbacks need no parameter annotations. Ids follow TanStack's derivation (`id`, else the `accessorKey` with dots as underscores, else a string `header`).

Where a value cannot be inferred (annotated `ColumnDef<Row>[]` arrays, display columns) it stays `unknown`. `NatTableColumnId` and `NatTableColumnValue` are exported for typing your own helpers.
