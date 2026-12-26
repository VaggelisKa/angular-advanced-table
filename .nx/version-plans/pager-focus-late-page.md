---
ng-advanced-table: patch
---

Keep keyboard focus in `NatTablePager` and `NatTablePagination` when the app accepts the first or last page later, for example after a fetch. The focused button became disabled and focus fell back to the page. It now moves to the other button, as it already did when the page changed at once.
