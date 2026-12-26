---
ng-advanced-table: patch
---

Place the second and later pinned columns of a `NatTable` right next to the one before them when the columns have no fixed width. The table counted every column without a `size` as 150 px wide, which left a gap or covered other columns.

A `NatGrid` with default column widths now ignores tables inside its cells when it measures its own header. A table in a cell with the same column id as a pinned column made the next pinned column cover it.
