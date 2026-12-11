---
ng-advanced-table: minor
---

**Breaking:** `NatTableService` is now the single owner of table state, and the surface (or a host that provides the service) is the only thing that drives it. Renderers no longer keep their own copy of uncontrolled state: `<nat-table>`, `<nat-list>`, and `<nat-table-static>` read `NatTableService.state` and commit changes back to it. The service seeds from `initialState` once, so swapping renderers under a host-provided service keeps sorting, filters, pagination, and the other slices instead of re-seeding them.

Consumer changes for code that injects `NatTableService` directly:

- `patchState(config)` becomes `configure(config)`. The configuration options (`enableSorting`, `stickyHeader`, `locale`, and the others) are now read-only signals; set them through `configure()` instead of calling `.set()` on them, or link your own signals with the new `connect({ enableSorting: mySignal })`, which the service then reads directly. The config types (`NatTableSurfaceConfig`, `NatTableSurfaceSources`, `NatTableColumnResizeMode`, `NatTableColumnSizingMode`, `NatTableDirection`) are exported for typing wrappers.
- `state` is now the resolved view state (controlled slices over the state the service owns). The controlled `[(query)]` and `[(state)]` slices are `controlledState`, and `surfaceInitialState` becomes `initialState`.
- `stateChangeEvent` becomes `stateChanges`. `setState`, `updateState`, `notifyStateChange`, and `surfaceMode` are removed; write state through the active controller's `patchState()` or the surface `[(query)]`/`[(state)]` bindings.

`NatTableSurface` splits its state binding in two:

- The new `[(query)]` binding (`Partial<NatTableQueryState>`) holds `sorting`, `globalFilter`, `columnFilters`, and `pagination`: the slices that decide which rows come back.
- `[(state)]` now holds only the view slices (`Partial<NatTableViewState>`): `columnVisibility`, `columnOrder`, `columnPinning`, `columnSizing`, and `rowSelection`. A query slice passed through `[state]` is ignored, so move `sorting`, filters, and pagination to `[query]`. `(stateChange)` emits only the view slices; the new `(queryChange)` emits the query slices.
- Each binding is written back only when one of its own slices changed, and the write keeps your current value for every slice that did not change, so a query signal that drives a data request (for example an Angular `resource` with `params: () => this.query()`) does not refetch when the user resizes or hides a column, even after you changed the query yourself.
- `initialState` and the per-slice outputs are unchanged. `NatTableQueryState` and `NatTableViewState` are exported; `NatTableUserState` is both combined.

Other surface behaviour changes:

- Swapping renderers inside a surface keeps uncontrolled state instead of re-seeding it from `initialState`, so no slice outputs fire for a swap.
- Only the slices you set through `[(query)]` or `[(state)]` are controlled. The surface writing the committed slices back no longer turns every slice into a controlled one, and neither does a consumer spreading that value to change one slice (`{ ...query, sorting }`): slices carried over unchanged keep their status, and spreading a slice to `undefined` releases only that slice. Any other value controls every slice it has, so setting a slice back to the last written value takes control again. Two changes in the same tick both apply, controlled or not. A released slice keeps its last controlled value instead of the value the table owned before you took control.
- A one-way `[query]` or `[state]` binding keeps the table on the bound value: a requested change is only emitted (`sortingChange`, `queryChange`, ...) and applies once you bind it, so ignoring the output rejects it, and requesting the same change again emits it again. `query` and `state` are now plain inputs paired with `queryChange` and `stateChange` outputs, so `[(query)]` and `[(state)]` work as before, but code that called `.set()` on the surface's `query` or `state` through a view query must bind a signal instead.
- An untouched column order is no longer pinned to the columns seen at mount; reordering `[columns]` renders in the new definition order until the user reorders columns.
- A change stores and reports only the slices it touched. Sorting in a single-select renderer no longer trims the selection a multiple-select renderer under the same service shows, or the selection bound through `[(state)]`.
- Renderers mounted at the same time under one service share one state (sorting, selection, pagination) instead of each keeping its own. When one of them unmounts, `controller()` falls back to the renderer still mounted, so companion controls stay connected.
