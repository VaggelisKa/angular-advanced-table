---
ng-advanced-table: patch
---

Stop a thin line of scrolled text from showing above the sticky header in Safari. It showed in tables without rounded corners, depending on where the scroll area started on the page. In Safari, the default of `--nat-table-sticky-top` is now `-0.5px` instead of `0`, and a table with a sticky header is its own stacking context: the `z-index` of anything inside a cell counts only within the table. Safari versions before 18.4 already worked that way.
