---
ng-advanced-table: patch
---

The select-all checkbox of `withNatTableSelectionColumn` no longer disappears when `withNatTableHeaderActions` adds a pin or move menu to its column. In a column that is too narrow for both, the menu button now stands below the checkbox, which makes the header about 28 px taller there. Pass a larger `size` to keep them side by side.
