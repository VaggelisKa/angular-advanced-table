---
ng-advanced-table: patch
---

Remove a redundant Angular view from each fixed-layout `NatTable` row that contains only plain text. Preserve the stacking order of neighboring rows so controls can overlap them. Restore the original cells when an immutable record is republished after a replacement getter throws.
