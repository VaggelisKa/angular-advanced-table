---
ng-advanced-table: patch
---

When a `NatTable` cell returns an Angular component, the table reads getters only on the current result, writes only changed inputs and waits for a listener before subscribing to an output. Republished rows also pick up edits to inputs and listeners on a cached component definition.
