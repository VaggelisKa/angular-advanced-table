---
ng-advanced-table: minor
---

Open, sort and scroll `NatGrid` faster and with much less memory. The keyboard and focus are handled once for the whole grid, instead of by several objects in every cell. Keys, tab stops, `ngGridCellWidget` and what screen readers get stay the same.

Focus is also lost less often. It now stays in the grid when the grid shows a loading or empty message and then rows again, or when the columns are replaced. It follows the focused row when a remote row window is reordered, and it moves to the cell when an editor closes and its row moves in Safari. Keys that are pressed very fast are no longer skipped.

Attributes that only repeated what the row or the browser already says are gone. If a test or a style selects on one of them, use the row or the cell's `data-column-id` instead:

- on cells: an automatic `id`, `aria-rowindex` (the row has it), `rowspan`, `colspan`, `aria-rowspan` and `aria-colspan` of `1`, `data-active="false"` and `aria-disabled="false"`. A cell still gets an `id` if its content uses `ngGridCellWidget`.
- on the table: `colwrap`, `rowwrap` and `aria-disabled="false"`.
