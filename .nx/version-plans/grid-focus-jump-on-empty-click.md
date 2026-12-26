---
ng-advanced-table: patch
---

Fix a jump in a virtualized `NatGrid`. Focusing a row, scrolling it away and then clicking an empty spot moved the grid back towards other rows and put focus on one of them. The scroll position now stays, and focus does too.
