---
ng-advanced-table: patch
---

Speed up reordering keyed rows in `NatTable` and keep keyboard focus on controls that move with their row without scrolling the table or page. Respect an editor that blurs itself during an in-place refresh. Prevent viewport drift in WebKit even when no control has focus. Skip row ID lookups for replacement data while the table shows an error.
