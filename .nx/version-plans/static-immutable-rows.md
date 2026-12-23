---
ng-advanced-table: minor
---

`NatTable` can reuse fixed text cells when their values match. Opt in to `immutableRows` to skip reading unchanged plain rows when replacing records. Leave it off for in-place changes or values that depend on external state. Skipped rows pick up changes to column size constraints. Both renderers share the base table styles. Only `NatGrid` loads styles for resizing, reordering, virtual rows and grid cell focus.
