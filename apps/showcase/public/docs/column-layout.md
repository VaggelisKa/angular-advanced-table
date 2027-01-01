Column layout covers how columns present at runtime: pinning, ordering, sizing, visibility, and sticky headers. Keep column meaning and cell rendering in [Columns](/docs/columns). Use this topic for presentation state.

## Layout responsibilities

Pinning, order, sizing, and visibility are state slices. App-owned controls and companion controls should patch the same table state. They are view slices, so bind them through `[(state)]` when the app needs to save or restore a layout. They never change which rows come back.

```ts
readonly layout = signal<Partial<NatTableViewState>>({
  columnPinning: { start: ['symbol'], end: [] },
  columnVisibility: { internalNotes: false }
});
```

```html
<nat-table-surface [enablePinning]="true" [(state)]="layout">
  <nat-table-column-visibility />
  <nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

`<nat-table-column-visibility>` from `ng-advanced-table/components` lists the hideable columns. A column leaves that list with `enableHiding: false`.

## Pinning and visibility

Pinning keeps important columns at a scroll boundary. Visibility lets users remove columns that are not useful for the current task.

Pin controls are disabled by default. Set `[enablePinning]="true"` on the surface to expose the pin menu for all header-action columns, then opt a single column out with `enablePinning: false`. A column's pin availability resolves as `column.enablePinning ?? surface.enablePinning`. The generated [selection column](/docs/row-selection#selection-column) has no menu by default.

Pinned boundaries use a one-pixel divider by default. A divider shadow is opt-in. Set one shared shadow-color token on a wrapper when the table needs stronger separation during horizontal scrolling. The library renders it as a single soft shadow that fades off the pinned edge, mirrors the direction per zone, and applies it only to the outermost visible cell in each pinned zone.

```css
.positions-table {
  --nat-table-pinned-divider-shadow-color: light-dark(rgb(232 235 238 / 35%), rgb(17 20 24 / 50%));
}
```

The shadow supplements the existing divider. Leave the token unset or set it to `transparent` to disable the shadow. The stock theme does not enable divider shadows.

To make the fade softer or more pronounced, set the shared `--nat-table-pinned-edge-shadow-size` token. It scales the fade for both pinned zones while keeping the one-pixel divider. The library still mirrors the direction per zone. The left zone fades rightward and the right zone leftward onto the scrollable content, so you never author a side-specific offset.

```css
.positions-table {
  --nat-table-pinned-divider-shadow-color: light-dark(rgb(15 23 42 / 25%), rgb(0 0 0 / 55%));
  --nat-table-pinned-edge-shadow-size: 10px;
}
```

## Reordering and resizing

Reordering changes the rendered column order. It is disabled by default. Set `[enableReordering]="true"` on the surface to enable drag/drop and keyboard column moves for every column, then opt one out with `meta: { reorderable: false }`. The header Move left/right menu items also need `withNatTableHeaderActions(columns, { enableColumnReorderActions: true })`; that option defaults to `false`. Leave the surface off and set `meta: { reorderable: true }` when only specific columns should expose those reordering paths.

Resizing changes width state and is also disabled by default. Set `[enableColumnResizing]="true"` on the surface to enable it for all columns, then opt a single column out with `enableResizing: false`. With the surface off, a column opts in with `enableResizing: true`. Both need keyboard support because pointer-only layout controls are not accessible enough for this table library.

Use `columnSizingMode="fill"` when columns should stretch to the available width. Use `columnSizingMode="fixed"` when column widths should stay authoritative and the table may scroll horizontally.

```html
<nat-table-surface [enableReordering]="true" [enableColumnResizing]="true" columnSizingMode="fixed" columnResizeMode="onEnd">
  <nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />
  <nat-table-scroll-control />
</nat-table-surface>
```

`columnResizeMode="onEnd"` commits a pointer resize after release. Use `"onChange"` only when live resizing should update layout continuously during the drag.

Reordering stays inside the current pinning zone: start, center, or end. In a left-to-right table, start is the left edge and end is the right edge. A column with `meta: { reorderable: false }` is not grabbed, but another reorderable column can still move past it and displace it.

## Horizontal scroll controls

`NatTableScrollControl` provides buttons, a range input, and position text for the table's horizontal scroll container. It is most useful with fixed sizing, pinned columns, or wide comparison tables where native horizontal scrollbars can be missed.

```html
<nat-table-scroll-control [scrollStep]="320" groupAriaLabel="Horizontal table scroll" [accessibilityLabels]="scrollLabels" />
```

```ts
import type { NatTableAccessibilityScrollControlLabels } from 'ng-advanced-table/locale';

readonly scrollLabels = {
  scrollLeftAriaLabel: 'Scroll positions left',
  scrollRightAriaLabel: 'Scroll positions right',
  scrollPositionAriaLabel: 'Horizontal position',
  scrollPositionText: ({ percentageText }) => `${percentageText}% scrolled`,
} satisfies NatTableAccessibilityScrollControlLabels;
```

Place the control inside the same `NatTableSurface` as the table. The control resolves the table scroll container through the surface controller and disables itself when there is no horizontal overflow. Keep `scrollStep` large enough to preserve context but smaller than the visible table width.

Keyboard mappings for the range input are in [Accessibility](/docs/accessibility#horizontal-scroll-control).

## Right-to-left layout

Set the `direction` input on `NatTableSurface` to lay the table out right to left. Without it the table uses the inherited CDK `Directionality`, then `ltr`. Column alignment follows the direction, so `end`-aligned columns sit on the left in RTL, and state rows and sub-header labels stay clamped to the start edge while the table scrolls horizontally. The left and right arrow keys, drag reordering and column resizing (pointer and keyboard) mirror with it as well.

Keyboard column moves and the Move left/right and Pin left/right menu items follow the screen, so left always means the left side. `columnPinning` and `columnOrder` follow the reading direction: columns in `columnPinning.start` sit on the right in RTL. So do `natTableMoveColumn` and `natTableCanMoveColumn` on the table meta, where `'left'` means toward the first column.

## Sticky table header

Headers are sticky by default, which keeps column context while users scroll long tables. Keep the vertical region height intentional so the sticky behavior is visible and predictable. Set `[stickyHeader]="false"` on the surface to turn it off.
