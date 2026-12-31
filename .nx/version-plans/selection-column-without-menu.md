---
ng-advanced-table: minor
---

**Breaking:** `withNatTableHeaderActions` no longer adds the pin and move menu to the column from `withNatTableSelectionColumn`. At the default width, the menu button hid the select-all checkbox. Dragging, the keyboard and the `columnPinning` and `columnOrder` state still move and pin the column. To get the menu back, set `meta.headerActions` of that column to `{}` and pass a `size` that fits both controls, such as 96. The row selection docs show how.
