---
ng-advanced-table: minor
---

**Breaking:** `withNatTableHeaderActions` no longer adds the pin and move menu to the column from `withNatTableSelectionColumn`. At the default width, the menu button hid the select-all checkbox. Users can no longer pin that column, or move it in `NatTable`. In `NatGrid` they can still move it by dragging or with the keyboard, and apps can still set `columnPinning` and `columnOrder`. To get the menu back, set `meta.headerActions` of that column to `{}` and pass a `size` that fits both controls, such as 96. The row selection docs show how.
