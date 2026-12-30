---
ng-advanced-table: patch
---

A server-rendered `NatGrid` with `enableColumnResizing` no longer changes its column widths, and with them its height, when the page becomes interactive. The page from the server now has the same widths as the grid after it is measured. A virtual `NatGrid` no longer starts wider than its container either. When the width of a grid does not divide evenly, the leftover pixels can end up in other columns than before.
