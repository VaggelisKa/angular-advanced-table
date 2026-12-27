---
ng-advanced-table: patch
---

Keep keyboard focus on a control inside a web component with an open shadow root when its cell moves. In `NatTable`, `NatGrid` and `NatList`, a sort, new data or a column move dropped the focus of such a control to the page, or moved it to the first control of the component. In `NatGrid` and in a `NatList` with `enableItemNavigation`, the arrow keys now also continue from the cell of that control instead of from the cell that was active before.
