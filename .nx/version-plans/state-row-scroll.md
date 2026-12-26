---
ng-advanced-table: patch
---

Stop `NatGrid` and `NatTable` from briefly becoming scrollable when the loading, empty, or error row appears. The row's enter animation moved the whole cell past the bottom of the table, so browsers with classic scrollbars flashed one and the columns shifted. The cell now stays in place and only its content moves. The `--nat-table-state-transition-*` tokens work as before.
