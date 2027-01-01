---
ng-advanced-table: patch
---

In a right-to-left table, moving a column to the left with Ctrl+Shift+Left (Cmd+Shift+Left on a Mac) or "Move left" in the header menu now moves it to the left. It went to the right before, and the other way round. "Pin left" and "Pin right" in the header menu also pin to the side they name, and screen readers announce the correct side when a pinned column moves. If your app swapped the `columnReorderLeft` and `columnReorderRight` keys, or the left and right texts, to work around this, remove the swap. That includes custom texts that read `zone`, `direction`, `pinSide` or `pinnedSide`, which now name sides of the screen. `natTableMoveColumn` and `natTableCanMoveColumn` keep their meaning: `'left'` is toward the first column.
