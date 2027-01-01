---
ng-advanced-table: patch
---

Row checkboxes are no longer cut off with `columnSizingMode="fixed"`. In Chrome, a checkbox from `withNatTableSelectionColumn` lost about 2 px at the default column size of 48. Selection checkboxes now have no margin at the sides, so in tables, in lists and on their own they stand up to 4 px closer to the start.
