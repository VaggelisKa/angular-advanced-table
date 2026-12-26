---
ng-advanced-table: patch
---

Escape on a closed column menu button returns focus to the header cell, as it already did from the sort button. The same now works for any closed menu button inside a `NatGrid` cell or a `NatList` item. While the menu is open, Escape still closes it first.
