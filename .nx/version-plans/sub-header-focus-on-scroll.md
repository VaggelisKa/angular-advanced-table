---
ng-advanced-table: patch
---

Keep a focused sub-header mounted while a virtualized `NatGrid` scrolls. Typing in an input of a `natTableSubHeader` template and then scrolling its group out of the window moved the grid back to the top once, and the typed text was lost. The input now keeps its text and focus, a sort or new data scrolls to its group, and arrow, Page and Control/Command keys on a focused sub-header start from its place in the grid, also when it is out of view. `NatTableRowWindowHost` has a new `subHeaderItems` signal that identifies sub-headers across sorts.
