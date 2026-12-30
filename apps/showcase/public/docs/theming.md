The table theme contract is CSS custom properties. Put tokens on an ancestor of the table and let inheritance flow through the core table, companion controls, and optional render-metrics UI.

## Recommended shape

Use `NatTableSurface` when you want the shared controller scope and companion-control wiring. The core table is visually headless by default. Import the opt-in stock theme, described in [Opt-in stock theme](#opt-in-stock-theme), or scope inherited `--nat-table-*` custom properties on a wrapper around the table, controls, and optional render-metrics UI.

```html
<section class="orders-table-theme">
  <nat-table-surface>
    <nat-table-pagination [pageSizeOptions]="[25, 50, 100]" />

    <nat-grid #table [data]="rows()" [columns]="columns" accessibleName="Orders" />

    <nat-table-scroll-control />
    <nat-table-column-visibility />
    <nat-render-metrics-panel [controller]="table" [store]="renderMetricsStore" />
  </nat-table-surface>
</section>
```

Start with the semantic table palette. The table, bundled controls, and render-metrics components inherit these values.

```css
.orders-table-theme {
  --nat-table-color-text: #111827;
  --nat-table-color-text-muted: #4b5563;
  --nat-table-color-accent: #2563eb;
  --nat-table-color-success: #166534;
  --nat-table-color-warning: #a16207;
  --nat-table-color-danger: #b91c1c;
  --nat-table-color-surface: #ffffff;
  --nat-table-color-surface-elevated: #ffffff;
  --nat-table-color-surface-sticky: #f9fafb;

  color-scheme: light;
}

[data-theme='dark'] .orders-table-theme {
  --nat-table-color-text: #f9fafb;
  --nat-table-color-text-muted: #cbd5e1;
  --nat-table-color-accent: #60a5fa;
  --nat-table-color-success: #86efac;
  --nat-table-color-warning: #fde68a;
  --nat-table-color-danger: #fca5a5;
  --nat-table-color-surface: rgb(15 23 42 / 92%);
  --nat-table-color-surface-elevated: #111827;
  --nat-table-color-surface-sticky: #1f2937;

  color-scheme: dark;
}
```

Use direct `--nat-table-*` overrides when the table needs a table-specific decision that should not affect the rest of the app.

```css
.orders-table-theme {
  --nat-table-header-background: #eef2ff;
  --nat-table-row-background-hover: #f8fafc;
  --nat-table-focus-ring-color: #1d4ed8;
  --nat-table-radius-chip: 0.75rem;
}
```

## Theme scope

Choose the narrowest scope that matches the product decision.

```css
.risk-table {
  --nat-table-color-accent: #7c3aed;
  --nat-table-header-background: #f5f3ff;
  --nat-table-pinned-divider-color: #c4b5fd;
}
```

For app-wide themes, put table tokens on the app root or theme attribute.

```css
:root {
  --nat-table-color-text: #111827;
  --nat-table-color-text-muted: #6b7280;
  --nat-table-color-accent: #2563eb;
  --nat-table-color-surface: #ffffff;
  --nat-table-color-surface-elevated: #ffffff;
  --nat-table-color-surface-sticky: #f9fafb;
  --nat-table-color-success: #15803d;
  --nat-table-color-warning: #a16207;
  --nat-table-color-danger: #b91c1c;

  color-scheme: light;
}

[data-theme='dark'] {
  --nat-table-color-text: #f9fafb;
  --nat-table-color-text-muted: #9ca3af;
  --nat-table-color-accent: #60a5fa;
  --nat-table-color-surface: #111827;
  --nat-table-color-surface-elevated: #1f2937;
  --nat-table-color-surface-sticky: #374151;
  --nat-table-color-success: #86efac;
  --nat-table-color-warning: #fde68a;
  --nat-table-color-danger: #fca5a5;

  color-scheme: dark;
}
```

If controls and the table live in different surfaces, put product tokens on their shared ancestor so both surfaces derive the same theme.

The live example below scopes `--nat-table-*` tokens on `NatTableSurface`, with a matching `[data-theme='dark']` override. It intentionally avoids private component classes and `::ng-deep`, so the same CSS can live in a consumer app stylesheet.

## Core table tokens

These are the most common stable `ng-advanced-table` tokens to override directly.

| Token                                       | Purpose                                                                                                                             |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `--nat-table-color-text`                    | Base table text color                                                                                                               |
| `--nat-table-color-border`                  | Shared surface and control border                                                                                                   |
| `--nat-table-color-divider`                 | Shared row and cell divider                                                                                                         |
| `--nat-table-font-family`                   | Table font family                                                                                                                   |
| `--nat-table-region-background`             | Scrollable table region background                                                                                                  |
| `--nat-table-region-border-color`           | Scrollable table region border                                                                                                      |
| `--nat-table-region-border-width`           | Scrollable table region border width                                                                                                |
| `--nat-table-radius-region`                 | Scrollable table region radius                                                                                                      |
| `--nat-table-header-background`             | Header background                                                                                                                   |
| `--nat-table-header-background-hover`       | Tint painted over the header background while a sortable column's header is hovered; `transparent` by default                       |
| `--nat-table-header-color`                  | Header text color                                                                                                                   |
| `--nat-table-font-weight-header`            | Header text font weight                                                                                                             |
| `--nat-table-font-size-header`              | Header text font size                                                                                                               |
| `--nat-table-letter-spacing-header`         | Header text letter spacing                                                                                                          |
| `--nat-table-text-transform-header`         | Header text transform                                                                                                               |
| `--nat-table-space-header-content-gap`      | Gap between the header label and its controls                                                                                       |
| `--nat-table-header-border-color`           | Header divider                                                                                                                      |
| `--nat-table-header-border-width`           | Header divider width                                                                                                                |
| `--nat-table-row-background`                | Default body row background                                                                                                         |
| `--nat-table-row-min-height`                | Minimum body row height; `auto` by default. Ignored by virtualized tables, whose rows use the `rowHeight` option                    |
| `--nat-table-row-background-hover`          | Hovered row background                                                                                                              |
| `--nat-table-row-background-focus`          | Focus-within row background                                                                                                         |
| `--nat-table-row-background-hover-pinned`   | Hovered row tint over pinned cells, layered on `--nat-table-pinned-background`                                                      |
| `--nat-table-row-background-focus-pinned`   | Focus-within row tint over pinned cells, layered on `--nat-table-pinned-background`                                                 |
| `--nat-table-font-weight-row-header`        | Font weight of row header cells                                                                                                     |
| `--nat-table-line-height-cell`              | Data cell line height                                                                                                               |
| `--nat-table-pinned-background`             | Pinned cell background                                                                                                              |
| `--nat-table-pinned-header-background`      | Pinned header cell background (falls back to `--nat-table-pinned-background`)                                                       |
| `--nat-table-pinned-divider-color`          | Pinned edge divider                                                                                                                 |
| `--nat-table-pinned-divider-shadow-color`   | Shared opt-in shadow color for both pinned-zone boundaries                                                                          |
| `--nat-table-pinned-edge-shadow-size`       | Shared size of the pinned-zone fade; the library mirrors its direction per zone                                                     |
| `--nat-table-cell-border-color`             | Body cell divider                                                                                                                   |
| `--nat-table-cell-border-width`             | Body cell divider width                                                                                                             |
| `--nat-table-last-row-border-width`         | Bottom border of the final rendered body row; `0` by default                                                                        |
| `--nat-table-last-row-border-color`         | Bottom border color of the final body row (falls back to the cell divider)                                                          |
| `--nat-table-group-last-row-border-width`   | Bottom border width of the last row in each group, the row before a sub-header row (falls back to the cell divider width)           |
| `--nat-table-cell-color-positive`           | Positive semantic cell tone                                                                                                         |
| `--nat-table-cell-color-negative`           | Negative semantic cell tone                                                                                                         |
| `--nat-table-cell-color-warning`            | Warning semantic cell tone                                                                                                          |
| `--nat-table-cell-color-neutral`            | Neutral semantic cell tone                                                                                                          |
| `--nat-table-empty-state-color`             | Empty, loading, and error row text                                                                                                  |
| `--nat-table-font-size-empty-state`         | Empty, loading, and error row font size                                                                                             |
| `--nat-table-line-height-empty-state`       | Empty, loading, and error row line height                                                                                           |
| `--nat-table-space-empty-state`             | Empty, loading, and error row padding                                                                                               |
| `--nat-table-state-transition-duration`     | Duration of the empty, loading, and error row enter animation                                                                       |
| `--nat-table-state-transition-timing`       | Timing function of the state row enter animation                                                                                    |
| `--nat-table-state-transition-distance`     | Vertical offset the state content enters from; keep it within the row's block padding                                               |
| `--nat-table-state-transition-opacity-from` | Opacity the state row enters from                                                                                                   |
| `--nat-table-resize-handle-color`           | Column resize handle line, shown on header hover                                                                                    |
| `--nat-table-resize-handle-active-color`    | Full-height resize guide while dragging (falls back to `--nat-table-focus-ring-color`)                                              |
| `--nat-table-resize-handle-hit`             | Inline size of the resize handle's pointer target                                                                                   |
| `--nat-table-drag-preview-shadow`           | Shadow of the column reorder drag preview                                                                                           |
| `--nat-table-focus-ring-color`              | Keyboard focus indicator                                                                                                            |
| `--nat-table-focus-ring-width`              | Keyboard focus indicator width                                                                                                      |
| `--nat-table-space-cell-y`                  | Cell block padding                                                                                                                  |
| `--nat-table-space-cell-x`                  | Cell inline padding (shared base)                                                                                                   |
| `--nat-table-space-header-cell-x`           | Header cell inline padding (falls back to `--nat-table-space-cell-x`)                                                               |
| `--nat-table-space-data-cell-x`             | Data cell inline padding (falls back to `--nat-table-space-cell-x`)                                                                 |
| `--nat-table-sub-header-background`         | Table sub-header (group) row background; lists use `--nat-list-sub-header-background`                                               |
| `--nat-table-sub-header-color`              | Table sub-header (group) row text color; lists use `--nat-list-sub-header-color`                                                    |
| `--nat-table-space-sub-header`              | Table sub-header (group) row padding; lists use `--nat-list-space-sub-header`                                                       |
| `--nat-table-font-weight-sub-header`        | Table sub-header (group) row font weight; lists use `--nat-list-font-weight-sub-header`                                             |
| `--nat-table-sub-header-border`             | Table sub-header (group) row border; lists use `--nat-list-sub-header-border`                                                       |
| `--nat-table-sub-header-border-width`       | Table sub-header (group) row border width; lists use `--nat-list-sub-header-border-width`                                           |
| `--nat-table-sub-header-content-display`    | `display` of the table sub-header content box (`inline-flex`); it always fills the row up to the visible region width               |
| `--nat-table-sub-header-content-gap`        | Gap between the root nodes of a table sub-header template (`0`)                                                                     |
| `--nat-table-sub-header-content-align`      | `align-items` for the table sub-header content (`center`)                                                                           |
| `--nat-table-sub-header-content-justify`    | `justify-content` for the table sub-header content (`flex-start`); `space-between` puts a title at the start and a total at the end |

Set the border-width tokens to `0` when a design needs to remove the outer table boundary or internal dividers.

In a table that renders hundreds of rows, the hover color can be most of the work while someone moves the mouse over the rows or scrolls with the wheel, because the browser paints many of the rows around the pointer again. Turn it off when such a table feels slow with a mouse. Touch screens never show the color. With pinned columns the mouse still gets faster, but scrolling hardly does.

```css
.orders-surface {
  --nat-table-row-background-hover: transparent;
  --nat-table-row-background-hover-pinned: transparent;
}
```

If the rows have a color of their own, set `--nat-table-row-background-hover` to the value of `--nat-table-row-background`, or hovered rows lose it. The focus outline stays, but the row that has focus loses its tint while the pointer is on it. With `natTableVirtualize` only a few rows are drawn, so the hover color can stay.

### List renderer tokens

`NatList` is still a spike. These `--nat-list-*` tokens may change or be removed. By default the list lays every item out as a CSS grid whose field areas are named by column id, so you can position each column's field freely.

| Token                                     | Purpose                                                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--nat-list-gap`                          | Gap between list items                                                                                                                                              |
| `--nat-list-item-areas`                   | `grid-template-areas` for one item; area names are column ids (default stacks each visible column)                                                                  |
| `--nat-list-item-columns`                 | `grid-template-columns` for one item                                                                                                                                |
| `--nat-list-item-gap`                     | Gap between fields inside one item                                                                                                                                  |
| `--nat-list-item-align`                   | `align-items` for the fields of one item (`stretch`); `start` keeps each field content-sized instead of as tall as its row                                          |
| `--nat-list-flow-column-gap`              | Gap between slots on one line in the `flow` item layout (`1rem`); the row gap stays `--nat-list-item-gap`                                                           |
| `--nat-list-field-width-<column-id>`      | `flow` item layout: the column's slot as a percentage of the line (`100%` for a whole line); set one per visible column, equal split when none is set               |
| `--nat-list-item-padding`                 | Item padding                                                                                                                                                        |
| `--nat-list-item-background`              | Item background; transparent by default, so items inherit the page background                                                                                       |
| `--nat-list-item-background-selected`     | Item background while the row is selected (`data-selected="true"`)                                                                                                  |
| `--nat-list-item-border-width`            | Item border width; accepts 1-4 value shorthand (e.g. `1px 0` for divider-only items)                                                                                |
| `--nat-list-item-border-color`            | Item border color; a currentcolor mix by default, so it follows the page text color                                                                                 |
| `--nat-list-item-radius`                  | Item corner radius                                                                                                                                                  |
| `--nat-list-last-item-border-width`       | Bottom border width of the final item; `0` by default (the stock theme restores it for cards)                                                                       |
| `--nat-list-last-item-border-color`       | Bottom border color of the final item (falls back to the item border color)                                                                                         |
| `--nat-list-group-last-item-border-width` | Border width of the last item in each group, the item before a sub-header; takes the 1-4 value shorthand (e.g. `1px 1px 0`) and falls back to the item border width |
| `--nat-list-field-gap`                    | Gap between one field's label and value                                                                                                                             |
| `--nat-list-field-align`                  | `align-items` for one field (defaults to `baseline`)                                                                                                                |
| `--nat-list-field-flex-direction`         | `flex-direction` for one field (defaults to `row`)                                                                                                                  |
| `--nat-list-field-justify`                | `justify-content` for one field (defaults to `flex-start`)                                                                                                          |
| `--nat-list-label-font-weight`            | Field label weight                                                                                                                                                  |
| `--nat-list-label-font-size`              | Field label font size                                                                                                                                               |
| `--nat-list-label-color`                  | Field label color (defaults to `currentColor`)                                                                                                                      |
| `--nat-list-space-sub-header`             | Sub-header row padding for lists                                                                                                                                    |
| `--nat-list-sub-header-background`        | Sub-header row background for lists                                                                                                                                 |
| `--nat-list-sub-header-color`             | Sub-header row text color for lists                                                                                                                                 |
| `--nat-list-font-weight-sub-header`       | Sub-header row font weight for lists                                                                                                                                |
| `--nat-list-sub-header-border`            | Sub-header row border style for lists                                                                                                                               |
| `--nat-list-sub-header-border-width`      | Sub-header row border width for lists                                                                                                                               |
| `--nat-list-sub-header-content-display`   | `display` of the list sub-header content box (`block`); it always fills the sub-header row. Set `flex` or `grid` to lay out a template's root nodes                 |
| `--nat-list-sub-header-content-gap`       | Gap between the root nodes of a list sub-header template when the content is `flex` or `grid` (falls back to `--nat-list-item-gap`)                                 |
| `--nat-list-sub-header-content-align`     | `align-items` for the list sub-header content                                                                                                                       |
| `--nat-list-sub-header-content-justify`   | `justify-content` for the list sub-header content                                                                                                                   |
| `--nat-list-sub-header-columns`           | `grid-template-columns` for the list sub-header content when it is a `grid` (falls back to `--nat-list-item-columns`, so it follows the item columns)               |

When overriding `--nat-list-item-areas`, name every visible column in the template, or hide the rest via column visibility. A field whose column id is missing from the areas template falls back to implicit grid placement.

With `itemLayout="flow"` the item is a wrapping flex row instead of a grid: `--nat-list-item-areas` and `--nat-list-item-columns` are ignored, each field's slot is its `--nat-list-field-width-<column-id>` token, and `--nat-list-flow-column-gap` is carried as a gutter inside the slots, so the percentages still add up to a full line. See the List renderer topic.

The loading, empty, and error items share one base shape, so the tokens below restyle all three at once; each state then has its own accent token for the indicator (and, for the error state, the message color).

| Token                             | Purpose                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------- |
| `--nat-list-state-padding`        | Padding for every state item                                                 |
| `--nat-list-state-gap`            | Gap between the state indicator and its message                              |
| `--nat-list-state-justify`        | `justify-content` for the state item (e.g. `center`)                         |
| `--nat-list-state-min-height`     | Minimum height, useful to stop layout jumping between states                 |
| `--nat-list-state-color`          | Shared state message color                                                   |
| `--nat-list-state-background`     | Shared state background                                                      |
| `--nat-list-state-border-color`   | Shared state border color                                                    |
| `--nat-list-state-border-style`   | Shared state border style (defaults to `dashed`)                             |
| `--nat-list-state-radius`         | Shared state corner radius                                                   |
| `--nat-list-state-indicator-size` | Indicator diameter                                                           |
| `--nat-list-loading-accent`       | Loading indicator color (falls back to `--nat-table-color-accent`)           |
| `--nat-list-empty-accent`         | Empty indicator outline color (falls back to `--nat-table-color-text-muted`) |
| `--nat-list-error-accent`         | Error indicator and message color (falls back to `--nat-table-color-danger`) |

Each state item also carries a `data-state` attribute (`loading`, `empty`, or `error`) for consumer styling hooks. The loading indicator animates and honors `prefers-reduced-motion: reduce`.

## UI control tokens

`ng-advanced-table/components` controls consume the same theme. Common groups include:

| Group          | Common tokens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surface        | `--nat-table-card-background`, `--nat-table-card-border-color`, `--nat-table-card-border-color-hover`, `--nat-table-card-border-width`, `--nat-table-card-shadow`, `--nat-table-card-backdrop-filter`, `--nat-table-radius-card`, `--nat-table-radius-card-compact` (narrow viewports), `--nat-table-space-card`, `--nat-table-space-card-list` (padding when a list renderer is projected; defaults to `0`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Controls       | `--nat-table-color-text-muted`, `--nat-table-font-size-label`, `--nat-table-letter-spacing-label`, `--nat-table-text-transform-label`, `--nat-table-font-size-caption`, `--nat-table-space-control-block-gap`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Toolbar        | `--nat-table-toolbar-background`, `--nat-table-toolbar-gap`, `--nat-table-toolbar-padding` (all three also apply to the pagination row), `--nat-table-toolbar-group-gap`, `--nat-table-space-toolbar-gap` (pagination row gap when `--nat-table-toolbar-gap` is unset)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Chips          | `--nat-table-chip-background`, `--nat-table-chip-background-active`, `--nat-table-chip-background-hover`, `--nat-table-chip-border-color`, `--nat-table-chip-border-color-active`, `--nat-table-chip-border-color-hover`, `--nat-table-chip-shadow-active`, `--nat-table-chip-color`, `--nat-table-chip-count-color`, `--nat-table-chip-min-height`, `--nat-table-chip-padding-x`, `--nat-table-chip-min-width-column`, `--nat-table-font-size-chip-meta`, `--nat-table-radius-chip`; the page-size select uses `--nat-table-chip-min-height-compact`, `--nat-table-chip-padding-x-compact`, `--nat-table-font-size-chip-compact`                                                                                                                                                                                                                                                                                                               |
| Pager          | `--nat-table-pager-background`, `--nat-table-pager-background-hover`, `--nat-table-pager-border-color`, `--nat-table-pager-color`, `--nat-table-pager-label-color`, `--nat-table-pager-min-height`, `--nat-table-pager-padding-x`, `--nat-table-pager-shadow-hover`, `--nat-table-pager-disabled-opacity`, `--nat-table-font-size-pager-label`, `--nat-table-font-weight-pager`, `--nat-table-letter-spacing-pager`, `--nat-table-space-pager-gap`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Header actions | `--nat-table-sort-icon-color-active`, `--nat-table-sort-icon-color-idle`, `--nat-table-sort-icon-color-hover`, `--nat-table-sort-icon-color-disabled` (the sort icon colors also set the text color of a custom `sortIndicator`), `--nat-table-sort-icon-color` (fallback for the active color), `--nat-table-sort-icon-color-muted` and `--nat-table-sort-icon-muted-opacity` (the inactive arrow of a sorted column), `--nat-table-sort-icon-min-width`, `--nat-table-sort-icon-svg-width`, `--nat-table-sort-icon-svg-height`, `--nat-table-sort-icon-chip-background`, `--nat-table-sort-icon-chip-background-hover`, `--nat-table-sort-icon-chip-background-active`, `--nat-table-sort-icon-chip-padding`, `--nat-table-sort-icon-chip-radius`, `--nat-table-sort-button-color-sorted`, `--nat-table-sort-priority-color`, `--nat-table-space-header-actions-gap`, `--nat-table-space-header-controls-gap`, `--nat-table-pin-color-pinned` |
| Selection      | `--nat-table-selection-accent` (checkbox `accent-color`), `--nat-table-selection-size`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Motion         | `--nat-table-transition-fast`, `--nat-table-transition-medium`, `--nat-table-transition-slow` (surface card), `--nat-table-disabled-opacity`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Stacking       | `--nat-table-z-index-sticky-header`, `--nat-table-z-index-pinned-cell`, `--nat-table-z-index-drag-preview`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Reach for these direct tokens when a table control needs a local exception.

The motion tokens apply only when motion is allowed: under `prefers-reduced-motion: reduce`, the table, header actions, and companion controls drop their transitions and enter animations, so drag reorder, hover, and menu changes apply instantly.

### Scroll control tokens

`NatTableScrollControl` keeps its native range input and reads inherited tokens from the wrapper around the control and table. The component does not expose private selectors as theme API. The stock buttons draw as 36 × 36 px squares with a 24 px arrow and no inline padding, while an invisible pseudo-element extends each button's pointer target to `--nat-table-scroll-button-target-size` (44 px, the WCAG 2.5.5 AAA size), so the focus ring hugs the compact box without shrinking the tap area.

| Token                                         | Purpose                                                                                 |
| --------------------------------------------- | --------------------------------------------------------------------------------------- |
| `--nat-table-scroll-control-gap`              | Gap between the previous button, range group, and next button                           |
| `--nat-table-scroll-button-min-height`        | Existing fallback for both button axes when the logical sizing tokens are unset         |
| `--nat-table-scroll-button-min-inline-size`   | Minimum inline size of each button                                                      |
| `--nat-table-scroll-button-min-block-size`    | Minimum block size of each button                                                       |
| `--nat-table-scroll-button-target-size`       | Pointer target each button axis is extended to (never smaller than the visual box)      |
| `--nat-table-scroll-button-padding-x`         | Button inline padding                                                                   |
| `--nat-table-scroll-button-color`             | Button and arrow color                                                                  |
| `--nat-table-scroll-button-background`        | Button background                                                                       |
| `--nat-table-scroll-button-background-hover`  | Enabled button background on hover                                                      |
| `--nat-table-scroll-button-border-color`      | Button border color                                                                     |
| `--nat-table-scroll-button-shadow-hover`      | Enabled button shadow on hover                                                          |
| `--nat-table-scroll-button-disabled-opacity`  | Disabled button opacity                                                                 |
| `--nat-table-scroll-icon-size`                | Arrow icon inline and block size                                                        |
| `--nat-table-scroll-range-gap`                | Gap between the position copy and range input                                           |
| `--nat-table-font-size-scroll-position`       | Position-copy font size                                                                 |
| `--nat-table-scroll-position-min-inline-size` | Minimum inline size of the position-copy column                                         |
| `--nat-table-scroll-position-color`           | Position-copy color                                                                     |
| `--nat-table-scroll-range-min-inline-size`    | Minimum inline size of the native range input                                           |
| `--nat-table-scroll-range-accent`             | Existing native accent and fallback for both range color tokens                         |
| `--nat-table-scroll-range-track-block-size`   | WebKit and Firefox track thickness                                                      |
| `--nat-table-scroll-range-track-color`        | Uniform WebKit and Firefox track color; falls back to `--nat-table-scroll-range-accent` |
| `--nat-table-scroll-range-track-border`       | WebKit and Firefox track border                                                         |
| `--nat-table-scroll-range-track-radius`       | WebKit and Firefox track corner radius                                                  |
| `--nat-table-scroll-range-thumb-inline-size`  | WebKit and Firefox thumb inline size                                                    |
| `--nat-table-scroll-range-thumb-block-size`   | WebKit and Firefox thumb block size                                                     |
| `--nat-table-scroll-range-thumb-color`        | WebKit and Firefox thumb color; falls back to `--nat-table-scroll-range-accent`         |
| `--nat-table-scroll-range-thumb-border`       | WebKit and Firefox thumb border                                                         |
| `--nat-table-scroll-range-thumb-radius`       | WebKit and Firefox thumb corner radius                                                  |
| `--nat-table-scroll-range-disabled-opacity`   | Disabled range opacity                                                                  |
| `--nat-table-radius-chip`                     | Button corner radius shared with other controls                                         |
| `--nat-table-hover-lift`                      | Enabled button hover transform                                                          |
| `--nat-table-transition-medium`               | Button color, background, border, shadow, and transform transition                      |
| `--nat-table-focus-ring-color`                | Keyboard focus-ring color for buttons and range                                         |
| `--nat-table-focus-ring-width`                | Keyboard focus-ring width for buttons and range                                         |
| `--nat-table-focus-ring-offset`               | Keyboard focus-ring offset for buttons and range                                        |

Scope product-specific overrides on a wrapper. Every value below crosses Angular's component boundary through normal custom-property inheritance.

```css
.orders-scroll-theme {
  --nat-table-scroll-control-gap: 0.75rem;
  --nat-table-scroll-button-min-inline-size: 2.75rem;
  --nat-table-scroll-button-min-block-size: 2.75rem;
  --nat-table-scroll-button-padding-x: 0.75rem;
  --nat-table-scroll-button-color: #12372f;
  --nat-table-scroll-button-background: #d8f3e8;
  --nat-table-scroll-button-background-hover: #bce7d9;
  --nat-table-scroll-button-border-color: #4f8f7c;
  --nat-table-scroll-icon-size: 1.2rem;
  --nat-table-font-size-scroll-position: 0.8rem;
  --nat-table-scroll-position-min-inline-size: 6ch;
  --nat-table-scroll-position-color: #345c51;
  --nat-table-scroll-range-min-inline-size: 10rem;
  --nat-table-scroll-range-track-block-size: 0.5rem;
  --nat-table-scroll-range-track-color: #9bcbbb;
  --nat-table-scroll-range-track-border: 1px solid #4f8f7c;
  --nat-table-scroll-range-track-radius: 0;
  --nat-table-scroll-range-thumb-inline-size: 1.35rem;
  --nat-table-scroll-range-thumb-block-size: 1.35rem;
  --nat-table-scroll-range-thumb-color: #0f766e;
  --nat-table-scroll-range-thumb-border: 2px solid #ffffff;
  --nat-table-scroll-range-thumb-radius: 0.25rem;
  --nat-table-focus-ring-color: #0f766e;
}
```

The track is intentionally uniform rather than a JavaScript-maintained progress fill. In forced-colors mode, track, thumb, and focus styling switch to system colors so the native keyboard control remains visible.

Render-metrics widgets intentionally do not expose their own component-specific tokens. They inherit the shared semantic palette (`--nat-table-color-*`) so they remain readable in light and dark themes, while their compact KPI/chip styling stays internal.

## Opt-in stock theme

`ng-advanced-table` core is headless by default: with no theme applied, the table and companion controls render with conservative system-color fallbacks and inherit the page's colors. Neither the core table nor `NatTableSurface` ships the stock look as a built-in default.

To use the stock theme, add this import once at the top of `src/styles.css`, before any style rules.

```css
@import 'ng-advanced-table/components/theme.css';
```

If TypeScript reports `TS2882` for this stylesheet, remove its import from `main.ts` and keep the import in `src/styles.css`.

The stock theme follows the operating-system color scheme. Its palette uses `light-dark()` and the theme sets `color-scheme: light dark` on `:root`. To pin or toggle the mode, set `color-scheme` (and optionally a `[data-theme]` attribute) on a wrapper. Browsers without `light-dark()` (Safari before 17.5, including the Safari 17 baseline) get the same palette as plain light values with a `prefers-color-scheme: dark` override, so they follow the operating-system preference but not a `color-scheme` set on a wrapper; to pin or toggle the mode there, set the palette `--nat-table-color-*` tokens on the wrapper as shown in [Theme scope](#theme-scope).

Token precedence is unchanged. A `--nat-table-*` token set on any ancestor wrapper, or on the surface element itself, still wins over the opt-in theme. Derived stock values such as borders, dividers, and mixed colors recompute from your overridden palette tokens. If you inspect computed styles you may see a few internal `--sys-nat-table-*` variables. They are implementation detail. Never set them. Set the matching `--nat-table-*` token instead.

Product UI should scope tokens on a wrapper or `NatTableSurface` ancestor so all companion controls inherit the same theme, whether or not the opt-in stylesheet is imported.

The tables below list the main stock values and resolved core defaults. Use them as a reference if you want to replicate the stock look, override individual tokens on top of it, or build your own theme from scratch without importing `theme.css` at all.

### Palette and core

The palette is light/dark responsive via `light-dark(<light>, <dark>)`.

| Token                                       | Stock value or resolved default                                                                |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `--nat-table-font-family`                   | `'Inter', -apple-system, blinkmacsystemfont, 'Segoe UI', roboto, helvetica, arial, sans-serif` |
| `--nat-table-color-text`                    | `light-dark(#0f1419, #e6eaef)`                                                                 |
| `--nat-table-color-text-muted`              | `light-dark(#5b6672, #9aa4b1)`                                                                 |
| `--nat-table-color-accent`                  | `light-dark(#1f6feb, #4f8bff)`                                                                 |
| `--nat-table-color-success`                 | `light-dark(#127a3b, #3dd68c)`                                                                 |
| `--nat-table-color-warning`                 | `light-dark(#8f5f00, #e5b452)`                                                                 |
| `--nat-table-color-danger`                  | `light-dark(#b42318, #f15b5b)`                                                                 |
| `--nat-table-color-surface`                 | `light-dark(#fff, #14171c)`                                                                    |
| `--nat-table-color-surface-elevated`        | `light-dark(#fff, #14171c)`                                                                    |
| `--nat-table-color-surface-sticky`          | `light-dark(#f4f5f7, #1a1e24)`                                                                 |
| `--nat-table-color-border`                  | `light-dark(#e4e7eb, #262b33)`                                                                 |
| `--nat-table-color-divider`                 | `light-dark(#e4e7eb, #262b33)`                                                                 |
| `--nat-table-region-background`             | `var(--nat-table-color-surface)`                                                               |
| `--nat-table-header-background`             | `var(--nat-table-color-surface-sticky)`                                                        |
| `--nat-table-header-color`                  | `var(--nat-table-color-text-muted)`                                                            |
| `--nat-table-cell-border-color`             | `var(--nat-table-color-divider)`                                                               |
| `--nat-table-cell-color-positive`           | `var(--nat-table-color-success)`                                                               |
| `--nat-table-cell-color-negative`           | `var(--nat-table-color-danger)`                                                                |
| `--nat-table-cell-color-warning`            | `var(--nat-table-color-warning)`                                                               |
| `--nat-table-cell-color-neutral`            | `var(--nat-table-color-text-muted)`                                                            |
| `--nat-table-empty-state-color`             | `var(--nat-table-color-text-muted)`                                                            |
| `--nat-table-loading-state-color`           | `var(--nat-table-empty-state-color)`                                                           |
| `--nat-table-error-state-color`             | `var(--nat-table-cell-color-negative)`                                                         |
| `--nat-table-focus-ring-color`              | `var(--nat-table-color-accent)`                                                                |
| `--nat-table-font-size-header`              | `0.7rem`                                                                                       |
| `--nat-table-letter-spacing-header`         | `0.05em`                                                                                       |
| `--nat-table-text-transform-header`         | `uppercase`                                                                                    |
| `--nat-table-space-header-content-gap`      | `6px`                                                                                          |
| `--nat-table-font-weight-row-header`        | `600`                                                                                          |
| `--nat-table-line-height-cell`              | `1.4`                                                                                          |
| `--nat-table-row-background-hover-pinned`   | `color-mix(in srgb, var(--nat-table-color-accent) 7%, var(--nat-table-color-surface))`         |
| `--nat-table-row-background-focus-pinned`   | `color-mix(in srgb, var(--nat-table-color-accent) 6%, var(--nat-table-color-surface))`         |
| `--nat-table-sub-header-border`             | `none`                                                                                         |
| `--nat-table-sub-header-border-width`       | `0`                                                                                            |
| `--nat-table-font-size-empty-state`         | `0.88rem`                                                                                      |
| `--nat-table-line-height-empty-state`       | `1.6`                                                                                          |
| `--nat-table-space-empty-state`             | `32px 20px`                                                                                    |
| `--nat-table-state-transition-duration`     | `140ms`                                                                                        |
| `--nat-table-state-transition-timing`       | `ease-out`                                                                                     |
| `--nat-table-state-transition-distance`     | `2px`                                                                                          |
| `--nat-table-state-transition-opacity-from` | `0`                                                                                            |
| `--nat-table-resize-handle-color`           | `color-mix(in srgb, currentColor 24%, transparent)`                                            |
| `--nat-table-resize-handle-active-color`    | `var(--nat-table-focus-ring-color)`                                                            |
| `--nat-table-resize-handle-hit`             | `24px`                                                                                         |
| `--nat-table-drag-preview-shadow`           | `0 14px 30px rgb(15 23 42 / 16%), 0 0 0 1px rgb(128 128 128 / 30%)`                            |

### Controls

| Token                                          | Stock value or resolved default                                                         |
| ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| `--nat-table-radius-card`                      | `12px`                                                                                  |
| `--nat-table-radius-region`                    | `8px`                                                                                   |
| `--nat-table-radius-input`                     | `6px`                                                                                   |
| `--nat-table-radius-chip`                      | `6px`                                                                                   |
| `--nat-table-space-card`                       | `0`                                                                                     |
| `--nat-table-space-card-compact`               | `0`                                                                                     |
| `--nat-table-space-control-block-gap`          | `12px`                                                                                  |
| `--nat-table-space-chip-row-gap`               | `10px`                                                                                  |
| `--nat-table-chip-background`                  | `var(--nat-table-color-surface)`                                                        |
| `--nat-table-chip-background-active`           | `color-mix(in srgb, var(--nat-table-color-accent) 12%, var(--nat-table-color-surface))` |
| `--nat-table-chip-border-color`                | `var(--nat-table-color-border)`                                                         |
| `--nat-table-pager-background`                 | `var(--nat-table-color-surface)`                                                        |
| `--nat-table-pager-border-color`               | `var(--nat-table-color-border)`                                                         |
| `--nat-table-pager-background-hover`           | `color-mix(in srgb, var(--nat-table-color-text) 4%, var(--nat-table-color-surface))`    |
| `--nat-table-pager-padding-x`                  | `12px`                                                                                  |
| `--nat-table-pager-shadow-hover`               | `none`                                                                                  |
| `--nat-table-pager-label-color`                | `var(--nat-table-color-text-muted)`                                                     |
| `--nat-table-pager-disabled-opacity`           | `var(--nat-table-disabled-opacity)`                                                     |
| `--nat-table-font-size-pager-label`            | `0.8rem`                                                                                |
| `--nat-table-font-weight-pager`                | `500`                                                                                   |
| `--nat-table-letter-spacing-pager`             | `0`                                                                                     |
| `--nat-table-space-pager-gap`                  | `8px`                                                                                   |
| `--nat-table-card-border-width`                | `1px`                                                                                   |
| `--nat-table-card-border-color-hover`          | `var(--nat-table-color-border-strong)` (`light-dark(#d4d8dd, #343b45)`)                 |
| `--nat-table-card-backdrop-filter`             | `none`                                                                                  |
| `--nat-table-radius-card-compact`              | `10px`                                                                                  |
| `--nat-table-transition-slow`                  | `160ms ease`                                                                            |
| `--nat-table-toolbar-background`               | `transparent`                                                                           |
| `--nat-table-toolbar-gap`                      | `12px`                                                                                  |
| `--nat-table-toolbar-padding`                  | `10px`                                                                                  |
| `--nat-table-toolbar-group-gap`                | `4px`                                                                                   |
| `--nat-table-space-toolbar-gap`                | `14px`                                                                                  |
| `--nat-table-chip-color`                       | `var(--nat-table-color-text-muted)`                                                     |
| `--nat-table-chip-background-hover`            | `color-mix(in srgb, var(--nat-table-color-text) 4%, var(--nat-table-color-surface))`    |
| `--nat-table-chip-border-color-hover`          | `var(--nat-table-color-border-strong)` (`light-dark(#d4d8dd, #343b45)`)                 |
| `--nat-table-chip-border-color-active`         | `color-mix(in srgb, var(--nat-table-color-accent) 45%, transparent)`                    |
| `--nat-table-chip-shadow-active`               | `none`                                                                                  |
| `--nat-table-chip-count-color`                 | `var(--nat-table-color-text-muted)`                                                     |
| `--nat-table-chip-min-height`                  | `28px`                                                                                  |
| `--nat-table-chip-min-height-compact`          | `26px`                                                                                  |
| `--nat-table-chip-padding-x`                   | `10px`                                                                                  |
| `--nat-table-chip-padding-x-compact`           | `10px`                                                                                  |
| `--nat-table-chip-min-width-column`            | `132px`                                                                                 |
| `--nat-table-font-size-chip-meta`              | `0.72rem`                                                                               |
| `--nat-table-font-size-chip-compact`           | `0.78rem`                                                                               |
| `--nat-table-font-size-caption`                | `0.78rem`                                                                               |
| `--nat-table-letter-spacing-label`             | `0.06em`                                                                                |
| `--nat-table-text-transform-label`             | `uppercase`                                                                             |
| `--nat-table-sort-icon-color`                  | `var(--nat-table-color-accent)`                                                         |
| `--nat-table-sort-icon-color-muted`            | `color-mix(in srgb, var(--nat-table-color-text-muted) 60%, transparent)`                |
| `--nat-table-sort-icon-muted-opacity`          | `0.6`                                                                                   |
| `--nat-table-sort-icon-min-width`              | `0.8rem`                                                                                |
| `--nat-table-sort-icon-svg-width`              | `10px`                                                                                  |
| `--nat-table-sort-icon-svg-height`             | `12px`                                                                                  |
| `--nat-table-sort-icon-chip-background`        | `transparent`                                                                           |
| `--nat-table-sort-icon-chip-background-hover`  | `color-mix(in srgb, var(--nat-table-color-text) 6%, var(--nat-table-color-surface))`    |
| `--nat-table-sort-icon-chip-background-active` | `color-mix(in srgb, var(--nat-table-color-accent) 12%, var(--nat-table-color-surface))` |
| `--nat-table-sort-icon-chip-padding`           | `2px 3px`                                                                               |
| `--nat-table-sort-icon-chip-radius`            | `4px`                                                                                   |
| `--nat-table-sort-button-color-sorted`         | `var(--nat-table-color-text)`                                                           |
| `--nat-table-sort-priority-color`              | `inherit`                                                                               |
| `--nat-table-space-header-actions-gap`         | `12px`                                                                                  |
| `--nat-table-space-header-controls-gap`        | `6px`                                                                                   |
| `--nat-table-selection-accent`                 | `var(--nat-table-color-accent)`                                                         |
| `--nat-table-selection-size`                   | `18px`                                                                                  |

### Layout and stacking

| Token                                      | Stock value or resolved default  |
| ------------------------------------------ | -------------------------------- |
| `--nat-table-region-overflow-x`            | `auto`                           |
| `--nat-table-region-overflow-y`            | `auto`                           |
| `--nat-table-region-overscroll-behavior`   | `none`                           |
| `--nat-table-region-overscroll-behavior-x` | `none`                           |
| `--nat-table-region-overscroll-behavior-y` | `auto`                           |
| `--nat-table-max-height`                   | `inherit`                        |
| `--nat-table-min-height`                   | `auto`                           |
| `--nat-table-state-min-height`             | `var(--nat-table-min-height, 0)` |
| `--nat-table-height`                       | `inherit`                        |
| `--nat-table-sticky-top`                   | `0` (`-0.5px` in Safari)         |
| `--nat-table-z-index-sticky-header`        | `4`                              |
| `--nat-table-z-index-pinned-cell`          | `5`                              |
| `--nat-table-z-index-pinned-header`        | `6`                              |
| `--nat-table-z-index-focus-cell`           | `7` (focused pinned cells only)  |
| `--nat-table-z-index-resize-handle`        | `8`                              |
| `--nat-table-z-index-resize-guide`         | `9`                              |
| `--nat-table-z-index-drag-preview`         | `12`                             |

## Core-only tables

Pinned body and header cells always paint above unpinned cells, including when an unpinned cell has keyboard focus beneath a pin zone. The focus-cell layer is reserved for a focused pinned cell so its inset indicator remains visible without overtaking resize handles, resize guides, or drag previews. Pinned focus and hover tokens are composited as overlays over `--nat-table-pinned-background`; translucent consumer colors therefore keep an opaque pinned base instead of exposing scrolled content.

The core table is unstyled by default whether or not you use `NatTableSurface`. With or without the surface, it renders with system-color fallbacks unless you import the opt-in theme or provide tokens yourself. For a polished core-only table, import `ng-advanced-table/components/theme.css` or provide the core tokens yourself.

```html
<section class="plain-table">
  <nat-grid [data]="rows()" [columns]="columns" accessibleName="Orders" />
</section>
```

```css
.plain-table {
  --nat-table-color-text: #111827;
  --nat-table-region-background: #ffffff;
  --nat-table-region-border-color: #e5e7eb;
  --nat-table-header-background: #f9fafb;
  --nat-table-header-color: #4b5563;
  --nat-table-cell-border-color: #e5e7eb;
  --nat-table-row-background-hover: #f3f4f6;
  --nat-table-focus-ring-color: #2563eb;
}
```

## Semantic cell tones

Use `meta.cellTone` for semantic coloring and keep the meaning available in text or context.

```ts
{
  accessorKey: 'changePercent',
  header: 'Chg %',
  meta: {
    label: 'Change percent',
    align: 'end',
    cellTone: (context) => {
      const value = context.getValue<number>();

      if (value > 0) return 'positive';
      if (value < 0) return 'negative';

      return 'neutral';
    },
  },
  cell: (context) => `${context.getValue<number>().toFixed(2)}%`,
}
```

Then theme the tone tokens.

```css
.orders-table-theme {
  --nat-table-cell-color-positive: #166534;
  --nat-table-cell-color-negative: #b91c1c;
  --nat-table-cell-color-warning: #a16207;
  --nat-table-cell-color-neutral: #475569;
}
```

Do not encode business meaning only through color. Include signs, labels, icons with text alternatives, or nearby text that makes the state clear.

## Theming checklist

- Put tokens on a wrapper, feature shell, or app theme root.
- Prefer `--nat-table-*` tokens for new themes.
- Keep table, companion controls, and render metrics under the same theme scope.
- Use `color-scheme` for light and dark scopes.
- Verify focus-visible states after changing focus, border, header, chip, pager, or semantic colors.
- Keep text, controls, focus indicators, pinned dividers, and semantic tones at WCAG AA contrast.
- Do not target private component classes, generated DOM structure, Angular internals, or `::ng-deep`.
