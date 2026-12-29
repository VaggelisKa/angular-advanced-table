---
ng-advanced-table: minor
---

**Breaking:** a `NatGrid` with `natTableVirtualize` draws only the columns in and near the view, as it already does with rows. Grids with many columns open and scroll faster. The first and the last column, pinned columns, columns with `meta.rowHeader` and the column with focus are always there, the header is complete, and a grid whose columns mostly fit in the view draws all of them. The TypeScript API stays the same.

Check these if a virtual grid has columns far outside the view:

- Components in cells. They are destroyed when their column scrolls far away and created again when it comes back, so keep a draft or an open state outside the cell, keyed by row id.
- Tests, code and CSS that look for a cell. Scroll its column into view first, and find it by `data-column-id` or `aria-colindex` instead of its place in the row. A row can have empty cells with a `colspan` and `aria-hidden="true"` in the place of other columns.
- Tab, Find in the browser, copying, printing and pages without JavaScript. They only reach the columns that are drawn, as they already do with rows. The arrow keys, Home and End reach every cell.
- `natTableRowPlaceholder`. It renders once per drawn column.
- Cells taller than `rowHeight`, which it never supported. The height of their row now changes when their column comes and goes.
