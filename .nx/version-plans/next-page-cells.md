---
ng-advanced-table: patch
---

Going to another page is faster in paginated tables with components, templates or selection checkboxes. While the browser is idle, the table prepares empty cells for the next page, for up to 50 rows, so that a page change only has to fill them in. With 25 rows and selection checkboxes, the first page change takes about a quarter less time. Your cell functions, templates and components still only run for records that the page shows. Nothing changes for tables with only text, for tables that remove their rows while the next page loads, and in Safari, which has no `requestIdleCallback`. An app with zone.js is usually checked once or twice more after the rows change, and more often while the page is busy.
