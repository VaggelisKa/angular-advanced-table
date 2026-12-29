---
ng-advanced-table: minor
---

**Breaking:** a `NatGrid` with `natTableVirtualize` draws only the columns in and near the view, as it already does with rows. Grids with many columns open and scroll faster. The first column, pinned columns, columns with `meta.rowHeader` and the column with focus are always there, the header is complete, and a grid whose columns mostly fit in the view draws all of them. The TypeScript API stays the same.

Check these if a virtual grid has columns far outside the view:

- Components in cells. They are destroyed when their column scrolls far away and created again when it comes back, so keep a draft or an open state outside the cell, keyed by row id.
- Tests and code that look for a cell. Scroll its column into view first. A row can also have empty cells with a `colspan` and `aria-hidden="true"` in the place of the other columns.
- Cells taller than `rowHeight`, which it never supported. The height of their row now changes when their column comes and goes.
