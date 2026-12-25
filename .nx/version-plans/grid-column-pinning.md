---
ng-advanced-table: patch
---

Draw a column once when `columnPinning` lists it in both `start` and `end`. It is pinned to the start, and state changes report it there only.

Keep the horizontal scroll position of `NatGrid` when a column change moves the focused cell. Pinning or reordering another column could scroll the grid to that cell. Unpinning the focused cell's own column still scrolls to it.

Scroll a header that is moved with the keyboard, by dragging, or with "Move left" and "Move right" in its menu out from under pinned columns. It could stay partly or fully hidden behind them.
