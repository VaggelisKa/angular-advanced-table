---
ng-advanced-table: patch
---

Use less memory in `NatTable` and open it faster. Each row now sets the inline styles of its cells itself, without a directive on every cell. A table with default settings and 6,000 cells needs about 1.3 MB less. Pinning a column in a `columnSizingMode="fixed"` table keeps the text cells instead of replacing them. Columns with `cellMaxLines: Infinity` no longer repeat their width as an inline style in that mode, so these tables gain the most.
