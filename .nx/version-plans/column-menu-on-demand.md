---
ng-advanced-table: patch
---

Load the column menu only when a table shows one. A minimal sortable table now adds about 87 kB (gzip) to an app instead of 108 kB, because the menu and its overlay code moved to a separate chunk. Tables with a menu button fetch it when the browser is idle, so the first opening rarely waits. If that download fails, the error goes to Angular's `ErrorHandler` and the next press tries again. Some Safari versions only try again after a reload. Pressing `ArrowUp` on the menu button now focuses the last item instead of the first.

Tests that press the menu button need `await fixture.whenStable()` before they look for the menu.

Add `NAT_TABLE_HEADER_SCROLLER`, which `NatGrid` provides, so that a custom header control can scroll a header into view without importing `NatTableReorderService`.
