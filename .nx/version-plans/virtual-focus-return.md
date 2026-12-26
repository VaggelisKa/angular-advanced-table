---
ng-advanced-table: patch
---

Keep the focused row of a virtualized `NatGrid` mounted when a script moves focus out of the grid and straight back, as a closing dialog can do. After scrolling away, focus sat on a different row and the arrow keys continued from there.
