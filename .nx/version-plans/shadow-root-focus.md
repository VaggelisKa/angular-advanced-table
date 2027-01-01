---
ng-advanced-table: patch
---

Tables inside a shadow root, such as in a component with `ViewEncapsulation.ShadowDom` or a web component, keep keyboard focus as they do elsewhere. Before, the focus went to the page when the focused cell, header or control moved to another place, when rows changed in a virtual `NatGrid`, and when `nat-table-pager` or `nat-table-pagination` reached the first or last page.
