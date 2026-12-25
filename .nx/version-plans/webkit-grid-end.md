---
ng-advanced-table: patch
---

Fix jumping to the end of a large virtualized `NatGrid` in WebKit, the engine behind Safari. Ctrl+End, or setting the scroll position directly, could move focus to the last row but leave the grid scrolled near the top. The scroll height now stays the same while rows are swapped, so the scroll position is kept.
