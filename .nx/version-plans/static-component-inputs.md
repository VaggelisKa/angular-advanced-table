---
ng-advanced-table: patch
---

Speed up `NatTable` cells that return Angular components. Each cell now reads input getters only on the current callback result and forwards only changed inputs to Angular.
