---
ng-advanced-table: patch
---

Build and test against `@angular/aria` and `@angular/cdk` 22.3.5, which open large `NatGrid` tables much faster. A grid of 1,000 rows and 8 columns opened in about 1.5 s instead of 9 s in our benchmark. Upgrade both packages in your app to get this. The published peer ranges are unchanged (`^22.2.0`).

Keep keyboard focus in `NatGrid`, and in `NatList` with `enableItemNavigation`, when the focused row or column moves. With `@angular/aria` 22.3.5, sorting, reordering or pinning would otherwise drop focus to the page.
