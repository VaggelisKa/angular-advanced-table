---
ng-advanced-table: patch
---

A server-rendered `NatGrid` with `enableColumnResizing` no longer changes its column widths, and with them its height, when the page becomes interactive. The page from the server now has the same widths as the grid after it is measured. A virtual `NatGrid` no longer starts wider than its container either. Where scrollbars take up space, as on Windows, a grid that is not virtual but scrolls inside a fixed height is still sent wider by its scrollbar. When the width of a grid does not divide evenly, the leftover pixels can end up in other columns than before. Where nothing can measure the grid, as in jsdom tests, a resizable `NatGrid` now renders a `<colgroup>` too, so snapshots of it can change.
