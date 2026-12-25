---
ng-advanced-table: patch
---

Speed up data edits and row moves in `NatGrid`. Text cells render without a cell renderer, and an edit checks only the cells whose value or column changed. Cells with a custom renderer or a projected template still update with every data change.
