Hide sort, pin, resize, and reorder UI on small viewports without turning off programmatic sorting. The library does not detect viewports. Your app feeds a reactive condition into the same column-composition APIs used everywhere else.

## The computed-columns pattern

Feed CDK `BreakpointObserver`, a `matchMedia` signal, a device service, or a user preference into a `computed()` that rebuilds columns.

```ts
readonly isMobile = toSignal(
  inject(BreakpointObserver)
    .observe('(max-width: 767px)')
    .pipe(map((result) => result.matches)),
  { initialValue: false }
);

readonly columns = computed(() =>
  withNatTableHeaderActions(baseColumns, {
    enableSortActions: !this.isMobile(),
    enableColumnPinActions: !this.isMobile()
  })
);
```

Sort, pin, and resize UI are all gated by surface enablers that default off. Bind the same breakpoint signal to `[enableSorting]`, `[enablePinning]`, and `[enableColumnResizing]` so every capability's header UI drops out together on mobile. The `enableSortActions` and `enableColumnPinActions` helper options above are a complementary per-column-action layer. The header control shows only when the column's own flag (`enableSorting` or `enablePinning`, falling back to the surface enabler) and the helper option both resolve true. A column that sets `enableSorting: true` itself keeps its sort button when the surface binding turns off; resizing resolves the same way through `enableResizing`.

```html
<nat-table-surface [enableSorting]="!isMobile()" [enablePinning]="!isMobile()" [enableColumnResizing]="!isMobile()" [(query)]="query">
  <nat-grid [columns]="columns()" [data]="data" accessibleName="Responsive capabilities demo table" />
</nat-table-surface>
```

When the breakpoint signal flips, the `computed` re-wraps the columns and the headers re-render. The generated sort and menu buttons keep focus. Define `cell` and `header` functions that render your own controls outside the `computed`, as `baseColumns` does above. A new function starts with a new component, which loses the focus and state of the old one. A header that gains or loses its sort button also renders its content anew. Applying `withNatTableHeaderActions(...)` repeatedly is safe. It unwraps previously wrapped headers before installing the next wrapper, so reactive column builders can compose it without nesting the generated controls.

## Capability opt-out table

| Capability                                      | Mobile opt-out                                                |
| ----------------------------------------------- | ------------------------------------------------------------- |
| Sort button and indicator                       | `enableSortActions: false` (helper option)                    |
| Column resizing (handle, drag, keyboard)        | `[enableColumnResizing]="false"` (surface)                    |
| Pin menu                                        | `enableColumnPinActions: false` (helper option)               |
| Column reordering (drag, keyboard)              | `[enableReordering]="false"` (surface)                        |
| Reorder menu                                    | Off unless `enableColumnReorderActions: true` (helper option) |
| Programmatic sorting (`setSorting`, sort sheet) | Never disabled                                                |

`enableSortActions: false` removes the sort button and indicator from the header. There is no click or keyboard sort interaction because the control that would host it is gone. `aria-sort` on the header cell is unaffected. It announces the column's sort state, not its affordance, so screen readers still hear that a column is sorted when an app-owned control drove the sort. Per-column `meta.headerActions.enableSortActions` overrides the helper-level option for a single column, following the same resolution order as `enableColumnPinActions` and `enableColumnReorderActions`.

TanStack sorting stays fully enabled behind `enableSortActions: false`. `table.setSorting(...)` and columnDef-level `enableSorting` behave exactly as before. This library never maps the mobile opt-out to TanStack's table-level `enableSorting` option. See the Usage Boundary below for why.

## Usage boundary

Viewport detection belongs to the consuming application, not the table. Wire `BreakpointObserver`, a `matchMedia` signal, or a device or user-preference service into the computed-columns pattern above. The library adds no breakpoint config, media-query handling, or new dependency.

TanStack table-level `enableSorting` is never used to implement this opt-out. A runtime check against the installed `@tanstack/table-core` shows that with `enableSorting: false`, `table.setSorting(...)` writes the sorting state but `getSortedRowModel` silently drops it. Rows never sort, because the row model filters sorting state by `getCanSort()`, which returns `false` when the TanStack table-level flag is off. Mapping the mobile opt-out to that flag would silently break any app-owned sort sheet that sorts programmatically. `enableSortActions` only ever touches the header action UI.
