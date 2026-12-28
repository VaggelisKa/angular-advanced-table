---
ng-advanced-table: patch
---

Give rows with buttons, inputs or selects in a cell the same height in Safari. Safari counted the text inside those controls as lines of the cell, so it could ignore `cellMaxLines: 1` or cut off the bottom of the controls, and equal rows could get different heights. In Safari, a `cellMaxLines` above `1` no longer applies to cells with several of these controls side by side. A limit of `1` is only reliable for cells with controls in columns with a width.
