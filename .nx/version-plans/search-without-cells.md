---
ng-advanced-table: patch
---

Searching is faster in a table that has a column without values, such as one with edit buttons, or a column that is empty in every record. For such a column, the first letter of a search, and every data change while the search was active, created all cells of every record, also of those on other pages. With 10,000 records and a page of 25 rows, the first letter takes about half the time. The search finds the same rows as before.
