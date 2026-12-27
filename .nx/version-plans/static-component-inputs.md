---
ng-advanced-table: patch
---

When a `NatTable` cell returns an Angular component, the table reads getters only on the current result and writes only changed inputs. Republished rows also pick up edits to inputs and listeners on a cached component definition. Each published output name keeps one subscription even if its first handler is `undefined`.
