---
ng-advanced-table: patch
---

Move focus from the column menu button to its header cell in `NatGrid` when Escape is pressed again right after it closed the menu. That key press did nothing if it came before Angular had updated the button. It works the same for menu buttons with `ngMenuTrigger` in a cell, also in `NatList` with item navigation.
