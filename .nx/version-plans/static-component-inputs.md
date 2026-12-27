---
ng-advanced-table: patch
---

When a `NatTable` cell returns an Angular component, the table reads getters only on the current result, writes only changed inputs and waits for a listener before subscribing to an output. If a callback reuses a component definition, the table picks up changes to inputs and listeners when you publish rows or update a signal the callback reads.
