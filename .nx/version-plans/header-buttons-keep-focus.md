---
ng-advanced-table: patch
---

The sort and menu buttons of `withNatTableHeaderActions` keep focus, and an open column menu stays open, when an app rebuilds its columns. Before, every rebuild created the headers again and the focus went to the page. Controls in your own `header` functions keep focus too when the rebuilt columns use the same function and the header still has, or still lacks, its sort button. A new function still starts with a new component.
