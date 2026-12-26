`NatList` (`<nat-list>`) is a spike renderer. The API may change or be removed. It renders rows as stacked label/value items instead of a grid, driven by the same shared table state as `NatGrid`. Column definitions, surface state, companion controls, and the data lifecycle are shared, so a list is a renderer choice, not a second table implementation.

## When to use the list

Use the list when a grid stops earning its columns:

- Narrow viewports where a table would scroll horizontally. Pair it with a consumer-owned breakpoint to swap renderers.
- Card-like records where each row reads better as a labeled block than as a row of cells.
- Renderer swaps inside one `nat-table-surface` (or one host-provided `NatTableService`), because the state (sorting, column order, visibility, selection, pagination) lives in the service, not in the renderer, and survives the swap.

The list deliberately ships no header UI, resizing, pinning, or reorder affordances. Sorting and field order are consumer-owned: write the surface state instead.

## Composition

The smallest composition is a surface for the state scope and the list itself:

```html
<nat-table-surface>
  <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" />
</nat-table-surface>
```

`columns` accepts the same TanStack `ColumnDef` array the table uses. Column ids double as grid-area names for item layout (see Item Layout And Theming).

Because list items draw their own chrome, the surface's card padding collapses to `0` around a projected list by default; set `--nat-table-space-card-list` to reopen it. Tables keep the regular `--nat-table-space-card` padding.

## Field labels

Each item renders one field per visible column, label first, value second:

- `meta.label` (or a string `header`) renders as the visible field label.
- `meta.hiddenHeaderLabel` renders the label screen-reader-only. That is the same contract as the table's hidden headers. Use it when the value is self-describing.
- A non-string `header` def (component, template, or function) renders through `flexRender` as the field label.

A `natTableCell` template projected into `<nat-list>` renders as that column's field value, exactly as it renders a table cell. See [Columns](/docs/columns). Without one, values render through the same `flexRender` pipeline as table cells. Strings, `flexRenderComponent`, and `TemplateRef` cells all work unchanged. The live example renders its status field with the same badge component the table cells use. Grid-coupled cell widgets (`ngGridCellWidget`) require the table's Aria grid context and cannot render inside a list.

## Item templates

Project an `ng-template natListItem` into `<nat-list>` to replace the whole body of every item with your own markup, for example a card component. Import `NatListItemTemplate` (and `NatListItemLabel` when items are activatable) from `ng-advanced-table`.

```html
<nat-list [columns]="columns" [data]="orders()" accessibleName="Orders" enableRowActivation (rowActivate)="open($event.rowData)">
  <ng-template natListItem [natListItemOf]="columns" let-order let-row="row">
    <app-order-card [order]="order" [selected]="row.getIsSelected()">
      <span natListItemLabel>{{ order.customer }}</span>
    </app-order-card>
  </ng-template>
</nat-list>
```

The list keeps the item element, selection attributes, item navigation, row activation, sub-header items, the loading, empty, and error items, and the item's padding, border, radius, and background tokens. The template replaces the fields, their labels, and their layout.

| Context field      | Value                                                   |
| ------------------ | ------------------------------------------------------- |
| `$implicit`        | The row object (`row.original`)                         |
| `row`              | The row, for selection and other row state              |
| `rowIndex`         | Zero-based position among the items of the current page |
| `selected`         | Whether the row is selected                             |
| `visibleColumnIds` | Ids of the visible columns in display order             |
| `table`            | The table instance                                      |

`[natListItemOf]="columns"` is a typing hint that types the row with your row type; it is never read at runtime.

What changes with an item template:

- Column visibility and column order no longer change what an item shows, because the template owns its content. Read `visibleColumnIds` when a template should follow them. Sorting, filtering, pagination, and selection keep working through the columns and the shared state.
- The field layout tokens (`--nat-list-item-areas`, `--nat-list-item-columns`, `--nat-list-item-gap`, `--nat-list-item-align`, the `--nat-list-field-*` tokens, and the flow tokens) style the built-in fields only. `itemLayout` has no effect.
- `natTableCell` templates and column `cell` renderers are not rendered inside a templated item.
- With `enableRowActivation`, mark the element that identifies the item with `natListItemLabel`; it names the activator button. Without one, the list warns in development and names the button with the first visible column value that is text or a number. A templated item shows no fields, so column `meta.rowActivation` does not switch its activator off. Interactive controls inside the template stack above the activator, so clicking them never activates the item.

To change a single field, keep the built-in item and use a `natTableCell` template instead.

## Shared state and companion controls

`NatList` implements `NatTableUiController`, so surface-bound companion controls resolve it exactly as they resolve a table: `nat-table-pagination` pages it, `nat-table-column-visibility` toggles fields, and consumer search registered through `NatTableService` filters it. Programmatic state flows through the same surface bindings or `patchState`: sorting, filters, and pagination through `[(query)]`, and visibility, order, pinning, sizing, and selection through `[(state)]` (see State).

```html
<nat-table-surface [(query)]="query">
  <nat-list [data]="orders()" [columns]="columns" accessibleName="Orders" />
</nat-table-surface>
```

```ts
readonly query = signal<Partial<NatTableQueryState>>({});

protected sortByTotal(): void {
  this.query.update((current) => ({ ...current, sorting: [{ id: 'total', desc: true }] }));
}
```

## Sub-header rows

`subHeaderColumn` groups list items under sub-header items exactly as it groups table rows: the shared engine forces a hidden primary sort so groups stay contiguous, user sorting applies within groups, and each group renders an `<li class="list-sub-header">` announced with item-flavored copy. `subHeaderOrder`, the `natTableSubHeader` template, and the per-renderer `enableSubHeaders` gate all work identically. See Sub-header rows for the full semantics, including the tokens that lay out a sub-header template and align it with the item columns.

## Selection and activation

`enableRowSelection` and `selectionMode` bridge the shared selection state. Pair them with `withNatTableSelectionColumn(...)` to render a real checkbox per item. Selected items expose `data-selected` for styling. `aria-selected` is absent because it is invalid on `role="listitem"`, and the checkbox conveys the state.

`enableRowActivation` (opt-in) renders a stretched activator button per item and emits `rowActivate` on click and Enter/Space. It is a real `<button>` because a focusable `<li>` exposes no interactive role to assistive technology; interactive controls inside fields stack above the activator, including controls rendered by a component or a `natTableCell` template, so a selection checkbox or a cell button never triggers activation.

Two deliberate consequences of the stretched-button design:

- The activator's accessible name is the item's first visible field, label plus value, for example "Order ORD-201". That is concise on purpose, since the item content is read as the list item body anyway. Order the columns so the identifying field comes first.
- The overlay owns mousedown across the item, so field text cannot be selected with the mouse while activation is enabled. Leave activation off (or trigger navigation from a dedicated control) when copyable values matter. A field whose column sets `meta.rowActivation: false` is the exception: it stacks above the activator, so clicks on it never activate and its text stays selectable. When every visible column opts out, no activator is rendered at all.

## Item navigation

`enableItemNavigation` (opt-in) switches the list to the same composite grid pattern the table uses. The whole list becomes one tab stop. Up/Down arrow keys move a roving focus between items. The cell-interaction model handles controls inside an item. Enter steps in, Tab/Shift+Tab cycle through them, Escape returns to the item. An input, select, or similar control keeps the arrow keys while it has focus. Items render as `role="row"`/`role="gridcell"` instead of plain list items, and screen readers get item-phrased keyboard instructions from the `listKeyboardInstructions` locale entry, falling back to `keyboardInstructions`.

```html
<nat-table-surface>
  <nat-list
    [columns]="columns"
    [data]="data"
    [enableItemNavigation]="true"
    accessibleName="Operations list"
    (rowActivate)="open($event)" />
</nat-table-surface>
```

Behavior changes while it is enabled:

- Items emit `rowActivate` on click and on the `rowActivate` shortcut directly, like table rows, and without `enableRowActivation`. The stretched activator button is not rendered, because the focusable gridcell already carries an interactive role, so field text becomes mouse-selectable again.
- Native controls inside fields (for example a selection checkbox) are managed into the roving tab order; clicks on them never trigger activation. A column with `meta.rowActivation: false` excludes its whole field from pointer activation, padding included. Keyboard Enter/Space targets the item (focus never sits on a field), so it keeps activating while at least one visible column participates; once every visible column opts out, the item stops emitting `rowActivate` for keyboard and click alike.
- With multi selection the grid carries `aria-multiselectable`, and each item row mirrors its selection state onto `aria-selected` alongside `data-selected`.

Leave it off for short lists: plain `role="list"` semantics are friendlier to screen-reader browse mode, and a handful of tab stops is not a traversal cost. Reach for it when the list is long enough that one tab stop per item would make keyboard traversal expensive.

## Data lifecycle

`dataStatus` drives the same loading, empty, and error model as the table, rendered as list items with a shared base shape. The table's `natTableLoading` / `natTableEmpty` / `natTableError` templates are accepted unchanged, and the `error` input carries the payload into the error template context.

## Item layout and theming

By default, every item is a CSS grid of named field areas. Area names are column ids, so consumers lay fields out freely without touching the renderer.

```css
nat-list {
  --nat-list-item-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
  --nat-list-item-areas: 'id id status' 'customer owner total';
}
```

The full token list (`--nat-list-*`, including the body-state tokens) is documented in Theming, and the opt-in stock theme styles the list out of the box.

## Flow item layout

Grid tracks cannot wrap per item: when one value is wider than its track (a large number on a narrow screen, say) the grid either breaks it mid-value or lets it overflow, and the only alternative is a layout where every item wraps. `itemLayout="flow"` is the opt-in answer. It lays each item out as a wrapping row of proportional slots instead:

- Fields whose values fit their slot stay on one line and keep the same width in every item, so a column aligns across the list up to the first field that had to widen.
- A field whose value is wider than its slot widens to fit it. The fields after it on that line shift along, and the ones that no longer fit the line wrap to the next line **in that item only**. Every other item keeps its single line.
- A value that fits its slot wraps internally first, so a secondary part such as `(+4%)` drops to a second line before the field widens or anything moves down.
- Values never break mid-word, so a long number stays whole; only a word wider than the whole item breaks, as a last resort, so it stays readable instead of overflowing. Keep values that must stay on one line free of breakable spaces.

```html
<nat-table-surface>
  <nat-list [columns]="columns" [data]="rows" accessibleName="Orders" itemLayout="flow" />
</nat-table-surface>
```

Slot widths are CSS, one token per column id, exactly like the grid area names: `--nat-list-field-width-<column-id>` is a percentage of the line (`100%` gives the field a whole line of its own). With no tokens set, the visible fields share the line equally. Once you set tokens, set one for every visible column (or hide the rest via column visibility), exactly as with `--nat-list-item-areas`: a column left without a token still takes its equal share of the full line, so a partial set no longer adds up to the line and can push a field onto a second line in every item. The gap between slots is `--nat-list-flow-column-gap` (`1rem`), carried as a gutter inside each slot so the percentages add up exactly; keep the item's inline padding (`--nat-list-item-padding`) at least half that gap, or the gutters overhang the item edge. A column id that is not a plain CSS identifier is escaped in the token name the way CSS escapes it, so the column `customer.name` reads `--nat-list-field-width-customer\.name`. The host also exposes the active layout as `data-item-layout="grid"` or `"flow"` for consumer styling.

```css
nat-list {
  --nat-list-field-width-customer: 50%;
  --nat-list-field-width-total: 25%;
  --nat-list-field-width-change: 25%;
  --nat-list-field-width-note: 100%;
  --nat-list-field-width-customer\.name: 50%; /* for a column with id "customer.name" */
}
```

A field's minimum width is its own minimum content width, label included. With the default row direction that is the label plus the value's longest word, so stack the two (`--nat-list-field-flex-direction: column`) when values should wrap internally as early as possible. `--nat-list-item-areas` and `--nat-list-item-columns` are ignored while the flow layout is active; the `grid` layout stays the default and is unchanged. Both layouts are the same markup, so `enableRowActivation`, `enableItemNavigation`, selection, and sub-headers behave identically. Bind `itemLayout` to a signal to switch layouts with a consumer-owned breakpoint.

## Accessibility

- `accessibleName` is required (the list takes no `caption`); dev mode warns when it is missing.
- The list summary announces items and fields where the grid announces rows and columns, via the `listSummary`, `listColumnVisibilityChange`, `listPageSizeChange`, `listPageChange`, `listSubHeaderRow`, and `listKeyboardInstructions` locale entries. Each falls back to its grid counterpart when only that one is overridden.
- State changes (sorting, filtering, selection, pagination) are announced through the same live region as the table.
- With `enableItemNavigation` the keyboard instructions join `aria-describedby`, and the roving gridcells take the same focus ring tokens as table cells (`--nat-table-focus-ring-width`, `--nat-table-focus-ring-color`).

## Limitations

- No header UI, column resizing, pinning, or reorder affordances. Drive sorting and field order through surface state.
- Grid-coupled cell widgets (`ngGridCellWidget`) cannot render inside a list.
- `nat-table-scroll-control` expects a scrollable region; the list region does not scroll by default, so give it a height and overflow before pairing the two.
