---
ng-advanced-table: patch
---

Move to the last page when client-side rows no longer reach the current one, for example after the app deletes rows or sets a filter itself. The table said that no rows match on "Page 3 of 1" while rows existed. With a bound `[query]`, the table proposes the new page through `(queryChange)` once. Manual pagination, a table that is loading, and a table without any data keep their page.
