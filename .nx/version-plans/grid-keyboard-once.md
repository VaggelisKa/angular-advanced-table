---
ng-advanced-table: minor
---

**Breaking:** `NatGrid` no longer writes a few attributes that only repeated what the row or the browser already says. The keyboard and focus are now handled once for the whole grid, instead of by several objects in every cell, so it opens, sorts and scrolls faster and with much less memory. Keys, tab stops, `ngGridCellWidget`, what screen readers get and the TypeScript API stay the same.

Check these if you upgrade:

- Tests and styles that select on a removed attribute. Use the row or the cell's `data-column-id` instead. Gone from cells: an automatic `id`, `aria-rowindex` (the row has it), `rowspan`, `colspan`, `aria-rowspan` and `aria-colspan` of `1`, `data-active="false"` and `aria-disabled="false"`. A cell still gets an `id` if its content uses `ngGridCellWidget`. Gone from the table: `colwrap`, `rowwrap` and `aria-disabled="false"`.
- Cell content that injects `GRID`, `GRID_ROW`, `Grid`, `GridRow` or `GridCell` from `@angular/aria/grid`. They are no longer provided. `GRID_CELL` still is.

Focus is also lost less often. It now stays in the grid when the grid shows a loading or empty message and then rows again, or when the columns are replaced. It follows the focused row when a remote row window is reordered, and it moves to the cell when an editor closes and its row moves in Safari. Keys that are pressed very fast are no longer skipped.
