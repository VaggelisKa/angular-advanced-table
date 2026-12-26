---
ng-advanced-table: patch
---

Speed up `NatGrid` when a column has a `cell` callback, which was slower since 3.4.0. Each time such a column got another width, sort indicator or pinned position, every cell in it threw its content away and drew it again. This happened while a grid opened too, and when new values changed the width of a column. A component in such a cell now also keeps its state and focus.
