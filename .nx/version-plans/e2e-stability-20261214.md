---
ng-advanced-table: patch
---

Stabilize two end-to-end checks. The toolbar caret handoff test now places the caret explicitly instead of pressing Home and End, which do not move the caret on macOS. Docs example previews now load after hydration and keep scrolling until the deferred preview renders.
