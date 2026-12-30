---
ng-advanced-table: patch
---

A control in a cell of a virtual `NatGrid` keeps focus when the rows change. Removing, adding, sorting or filtering rows moved the focus from a checkbox, button or input to its cell, even when its own row stayed where it was, so typing or the next key press went to the wrong place. If the row moves, the control now takes its focus and text along, as it already did in a `NatGrid` that is not virtual.
