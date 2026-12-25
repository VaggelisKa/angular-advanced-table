---
ng-advanced-table: patch
---

Sort flat rows with the installed TanStack Table version's own comparators, so the order always matches TanStack. From TanStack Table 9.3.6, `NaN` and invalid dates sort after every other value in ascending order, and `NatTable`, `NatGrid` and `NatList` now do the same.
