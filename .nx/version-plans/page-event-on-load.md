---
ng-advanced-table: patch
---

Stop `NatTableSurface` from reporting the starting page as a change when the table is inside `@if` or `@switch` and `NatTablePagination` is outside it. When the control did not offer the default page size, `(paginationChange)` and `(queryChange)` fired on load, up to three times, although the table was still on its starting page.
