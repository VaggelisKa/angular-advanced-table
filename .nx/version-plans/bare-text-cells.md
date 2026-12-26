---
ng-advanced-table: minor
---

**Breaking:** Text cells of a `NatTable` no longer contain a `.data-cell-content` element when every column sets `cellMaxLines: Infinity`. Tables with that setting open and update faster and send less HTML from the server. The element was never documented, but CSS or tests that target it in such a table must target the cell instead, for example by `data-testid="nat-table-cell-<column id>"`. Tables where any column keeps a line limit, which is the default, and rows with custom cells keep the element. With fixed column widths, cells of a column with `cellMaxLines: Infinity` no longer repeat the column width in an inline style, because the column already sets it.
