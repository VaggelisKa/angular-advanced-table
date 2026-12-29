---
ng-advanced-table: patch
---

Stop a thin line of scrolled text from showing above the sticky header in Safari. It showed in tables without rounded corners, depending on where the scroll area started on the page. In Safari, the default of `--nat-table-sticky-top` is now `-0.5px` instead of `0`.

In a table with a sticky header, Safari now places an absolutely positioned box in a cell from the table instead of the scroll area, unless something in the cell is positioned. In a table wider than its scroll area, this changes `right`, `bottom`, percentages and the width of a box without a set width. Give the box a positioned parent in the cell to avoid it.
