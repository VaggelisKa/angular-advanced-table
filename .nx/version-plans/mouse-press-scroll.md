---
ng-advanced-table: patch
---

Sort a column with the first click when the edge of a `NatGrid`, or a pinned column, partly covers it. Pressing the mouse on a partly covered cell or header scrolled it into view, so the button moved away before the click completed. This also affected buttons and links in cells. A mouse press or tap now leaves the scroll position alone. Keyboard focus still scrolls the cell into view.
