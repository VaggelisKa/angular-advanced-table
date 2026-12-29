---
ng-advanced-table: patch
---

Stop a thin line of scrolled text from showing above the sticky header in Safari. It showed in tables without rounded corners, depending on where the scroll area started on the page. In Safari, the default of `--nat-table-sticky-top` is now `-0.5px` instead of `0`.
