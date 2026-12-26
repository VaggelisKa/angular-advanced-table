---
ng-advanced-table: patch
---

Fix two focus problems in `NatGrid`. In a virtualized grid, focusing a row, scrolling it away and then clicking an empty spot moved the grid back towards other rows and put focus on one of them. The scroll position now stays, and focus does too. In a sub-header, an input, select or similar control now gets the arrow keys, Home and End. Before, the grid took them, so the text cursor or the selected option could not be moved with the keyboard. Escape still returns to the sub-header's cell.
