---
ng-advanced-table: patch
---

Keep updating `NatGrid` and `NatTable` when a body cell throws. An error in a column's `cell` callback, accessor or `cellTone` stopped the update, so that row and every row below it kept their old text. Now only the failing cell stays blank, or loses its tone, and everything else shows the new records. The error is still thrown, once the page is up to date, and a cell that keeps failing reports the same error once per record. Apps that extend either component keep the types they had.
