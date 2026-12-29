---
ng-advanced-table: patch
---

Resize a column group in `NatGrid` to the width where the pointer stops, and announce the width of the whole group. The arrow keys, Home and End with Alt now resize a focused group as well; before, they only announced a width. `columnSizing` no longer gets an entry for the group itself, and dragging a handle removes one that is already there. A grid where only column groups can be resized now lets the other columns make room, and its keyboard instructions mention resizing.
