Accessible table authoring is part of the table API. The core table handles grid roles, keyboard movement, state rows, live announcements, row selection attributes, and companion-control wiring. Your app still owns product copy, custom cells, dialogs, menus, and domain workflow accessibility.

## Minimum checklist

Before shipping a table, verify this list:

| Requirement                                                | Where to set it                                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Table has a clear accessible name                          | `caption` or `accessibleName`                                                                     |
| Every data column has a human label                        | `columnDef.meta.label`                                                                            |
| One identifying column is a row header                     | `columnDef.meta.rowHeader: true`                                                                  |
| Icon-only or utility headers remain named                  | `columnDef.meta.hiddenHeaderLabel`                                                                |
| Numeric cells align predictably                            | `columnDef.meta.align: 'end'`                                                                     |
| State rows have visible, meaningful text                   | `natTableLoading`, `natTableEmpty`, `natTableError` templates or `accessibilityText`              |
| Custom cell controls have names                            | App-owned `aria-label`, visible text, or design-system labels                                     |
| Interactive cells integrate with grid focus                | `ngGridCellWidget` on the real focusable element                                                  |
| Generated UI copy is localized                             | `provideNatTableLocales`, `provideNatTableControlsLocales`, `provideNatTableRenderMetricsLocales` |
| Enabled reordering and resizing have keyboard instructions | `accessibilityText.reorderKeyboardInstructions`, `accessibilityText.resizeKeyboardInstructions`   |

## Table name

Use `caption` when a visible table title belongs inside the grid. Use `accessibleName` when the page already has visible context and an extra caption would be redundant.

```html
<nat-grid [data]="rows()" [columns]="columns" caption="Open positions" />
```

```html
<nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />
```

A visible caption names the rendered grid. `accessibleName` remains the required captionless fallback for authoring.

## Names and labels

Provide `meta.label` for every column. Mark the primary identifying column as the row header, and align numeric values to the end edge. `meta.label` is used by summaries, live announcements, companion controls, header actions, selection and export helpers, and custom sort indicators. It matters most when the header is a component, function, icon, or non-human id.

Use `hiddenHeaderLabel` for compact utility columns where visible text would add clutter but assistive technology still needs a header label. The table renders hidden header labels as screen-reader-only text for both string and non-string headers, including columns wrapped with `withNatTableHeaderActions(...)`.

Column definition examples are in [Columns](/docs/columns#column-metadata).

## Table-specific copy

Use `accessibilityText` for product-specific descriptions, state copy, and live-announcement formatters.

```ts
import type { NatTableAccessibilityText } from 'ng-advanced-table';

readonly accessibilityText: NatTableAccessibilityText = {
  description: 'Sortable table of open positions with a sticky symbol column.',
  emptyState: 'No positions match the current filters.',
  loadingState: 'Loading positions.',
  errorState: 'Positions could not be loaded.',
  reorderKeyboardInstructions:
    'Use Control+Shift+Arrow keys to move columns. On macOS, use Command+Shift+Arrow keys.',
  resizeKeyboardInstructions:
    'Use Alt+Left and Alt+Right to resize the focused column. Use Alt+Home and Alt+End for bounds.',
  tableSummary: ({ visibleRowsText, totalRowsText, pageText, pageCountText }) =>
    `${visibleRowsText} of ${totalRowsText} rows visible. Page ${pageText} of ${pageCountText}.`,
  sortingChange: ({ columnLabel, sortState }) =>
    columnLabel ? `${columnLabel} sorted ${sortState}.` : 'Sorting cleared.',
};
```

```html
<nat-table-surface [accessibilityText]="accessibilityText">
  <nat-grid [data]="rows()" [columns]="columns" accessibleName="Open positions" />
</nat-table-surface>
```

Use table-specific copy for the instance. Use locale providers for common generated labels. Dictionaries, runtime locale changes, and rebuilt column definitions are in [Localization](/docs/localization).

Do not rely on placeholder text as a search input's only accessible label. Do not echo raw semantic tokens such as `ascending`, `pin`, or `hidden` directly into localized copy unless those tokens are translated for users.

## State rows

Use `dataStatus` and state templates for loading, empty, and error rows. The table owns row placement. Your app owns fetching, retrying, and error classification. Templates and `filtered` empty-state context are in [Data lifecycle](/docs/data-lifecycle).

Custom state templates should include visible text or accessible names that make sense without color or icons. Focusable controls inside state templates can be normal buttons, links, or inputs.

## Custom interactive cells

Show Angular components in cells with a [cell template](/docs/columns#cell-templates) or `flexRenderComponent(...)`. Put `ngGridCellWidget` from `@angular/aria/grid` on the real focusable element inside the custom component. Full cell-component examples are in [Custom cell components](/docs/columns#custom-cell-components).

`(rowActivate)` is for row-level primary actions. It ignores events from interactive descendants such as buttons, links, inputs, menu items, and contenteditable regions. When a cell holds a small control, also set `meta.rowActivation: false` on that column so the cell padding is not a second, larger row target next to it. See [Row activation](/docs/columns#row-activation) for the WCAG 2.5.8 target-spacing reasoning.

## Selection accessibility

Row selection is enabled with `[enableRowSelection]="true"` and optionally a generated checkbox column from `withNatTableSelectionColumn(...)`. Rows expose `aria-selected` while selection is enabled. The grid exposes `aria-multiselectable="true"` only in multiple mode. Selection changes are announced through the table live region. Wiring and select-all behavior are in [Row selection](/docs/row-selection).

## Horizontal scroll control

`NatTableScrollControl` keeps a native `input[type="range"]` slider with its generated accessible name, numeric value, and position text. Do not add a custom role to the range input.

When the range has focus, these keys move the table's horizontal scroll position:

| Key                                                              | Action                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ArrowLeft or ArrowDown                                           | Decrease by 10% of the visible table width, rounded to at least 1px                  |
| ArrowRight or ArrowUp                                            | Increase by 10% of the visible table width, rounded to at least 1px                  |
| Shift + ArrowLeft or ArrowDown                                   | Decrease by 10% of the available horizontal scroll distance, rounded to at least 1px |
| Shift + ArrowRight or ArrowUp                                    | Increase by 10% of the available horizontal scroll distance, rounded to at least 1px |
| PageUp                                                           | Increase by one visible table width                                                  |
| PageDown                                                         | Decrease by one visible table width                                                  |
| Home or End                                                      | Move to the start or end                                                             |
| Control + ArrowLeft/ArrowRight or Command + ArrowLeft/ArrowRight | Move to the start or end                                                             |

The control prevents the browser's native range handling only for those exact mappings. Alt and mixed primary-plus-Shift combinations remain native and unprevented.

## Final review

Answer these questions before considering a table accessible:

- Can a screen-reader user identify the table without seeing the page?
- Are all column labels meaningful outside the visual layout?
- Do custom cells expose names and keyboard behavior through real controls?
- Do state rows communicate loading, empty, and error states through text?
- Are generated summaries, controls, and announcements localized?
- Do focus indicators, text, controls, pinned columns, and semantic tones meet WCAG AA contrast?
