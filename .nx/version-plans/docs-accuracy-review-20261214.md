---
ng-advanced-table: patch
---

Correct consumer documentation and the `nat-best-practises` skill against what the library does:

- Samples no longer throw or misbehave: the empty-state template binds `let-filtered="filtered"`, the basic fetching table sits in a surface, export buttons outside a toolbar drop `natToolbarItem`, and render metrics wire the required `store` input with `emitRowRenderEvents`.
- The header Move menu items need `enableColumnReorderActions: true`; a column's own `enableSorting`, `enablePinning`, or `enableResizing` wins over the surface enabler; headers are sticky by default; `dataStatus` has no empty value.
- Theming lists the public tokens the component CSS reads, the keyboard topic lists the column-resize keys, and the skill covers the virtualization entry point, one-way `[query]` rejection, slice release, and custom pagers.
