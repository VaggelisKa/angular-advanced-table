The table uses an ARIA grid keyboard model. Users move between cells with arrow keys and can enter interactive cell content without losing the table navigation context.

## Grid navigation

When focus moves to a body or header cell that is partially hidden by a pinned column zone, the table scrolls horizontally so the cell is centered in the unobscured span. Pinned cells and cells already fully visible do not move the scroll position.

## Static table renderer

When the grid keyboard model is unwanted, for example read-only embeds, print views, or test pages, render `<nat-table>` instead of `<nat-grid>`. It shares the same engine and surface state (sorting, pinning, column order, visibility, sizing, sub-headers, data states), but renders a plain semantic table. There is no ARIA grid, no cell tab stops, and no managed in-cell controls, so controls inside cells stay in the natural tab order. Column resize and reorder controls are omitted, and cells built on `ngGridCellWidget` require the grid context and cannot render there. Because it imports neither the grid nor the drag machinery, static-only consumers tree-shake those away.

## Interactive cells

Press Enter on a focused grid cell to move focus into the first interactive control. Tab and Shift+Tab move through controls inside the grid, and Escape returns focus to the cell.

Cells whose entire content is one arrow-safe control can delegate directly to that control. Inputs, selects, comboboxes, and other arrow-consuming controls stay on the Enter-to-interact model.

While an input, select, radio button, or other control that uses the arrow keys has focus, it gets the arrow keys, Home, and End, and the grid does not move. Press Escape to return to the cell, where these keys move through the grid again. This is the same in body cells, header cells, and [sub-headers](/docs/sub-header-rows), and in `<nat-list>` with `enableItemNavigation`. The column shortcuts below don't react either while such a control in a header has focus. On a button, link, or checkbox, which don't use the arrow keys, they keep moving through the grid.

Header cells follow the same model. Sort buttons and column menus rendered by `withNatTableHeaderActions(...)` are managed controls instead of extra tab stops. A header whose only control is its sort button delegates focus to it, so a single Enter sorts.

## Column shortcuts

Column reordering exposes keyboard paths when `[enableReordering]="true"` is set on the table surface. Every column then reorders by default unless it opts out with `meta: { reorderable: false }`. With the surface off, `meta: { reorderable: true }` opts one column into keyboard reordering, drag/drop, and companion move actions. Resizing exposes keyboard paths once the surface sets `[enableColumnResizing]="true"`, for every column except those with `enableResizing: false`. Resize keys work on a focused header cell, mirror in right-to-left layouts, and cannot be remapped through `[keybindings]`. Keep visible instructions and configured shortcuts aligned with `aria-keyshortcuts` when you customize keybindings.

## Default shortcuts

| Action                       | Default keys                         | What it does                                                                                  |
| ---------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| Row activation               | `Enter`, `Space`, `Spacebar`         | Emits `(rowActivate)` on the active row                                                       |
| Column reorder left or right | `Mod+Shift+ArrowLeft` / `ArrowRight` | Moves the column inside its pinning zone                                                      |
| Enter cell controls          | `Enter`                              | Focuses the first interactive control in the selected cell                                    |
| Exit cell controls           | `Escape`                             | Returns focus from an inside control to the parent cell                                       |
| Next control in cell         | `Tab`                                | Moves to the next interactive control in the cell                                             |
| Previous control in cell     | `Shift+Tab`                          | Moves to the previous interactive control in the cell                                         |
| Resize column                | `Alt+ArrowLeft` / `ArrowRight`       | Narrows or widens a resizable column by 8px from its header                                   |
| Resize column to min or max  | `Alt+Home` / `End`                   | Sets a resizable column to its minimum width, or to its maximum (40px wider when it has none) |

`Space`, `Spacebar`, lowercase `space`, and the browser `KeyboardEvent.key` value `' '` are treated as the same Space key. ARIA serialization emits the canonical `Space` token for all of these aliases.

`Mod` (also `CmdOrCtrl` or `CommandOrControl`) resolves to Command (`metaKey`) on macOS and iOS, and to Control (`ctrlKey`) on Windows and Linux.

## Shortcut formats

Keybindings accept a string, a `NatTableShortcut` object, or an array of either.

```ts
const keybindings = {
  columnReorderLeft: 'Mod+ArrowLeft',
  columnReorderRight: 'Mod+ArrowRight'
};
```

```ts
const keybindings = {
  rowActivate: { key: 'Space', cmdOrCtrlKey: true }
};
```

```ts
const keybindings = {
  rowActivate: ['Enter', { key: 'a', ctrlKey: true }]
};
```

`NatTableShortcut` uses standard `KeyboardEvent` property names: `key`, `ctrlKey`, `altKey`, `shiftKey`, `metaKey`, and `cmdOrCtrlKey`.

## Custom keybindings

Use `[keybindings]` on the table surface for per-table overrides, or `NAT_TABLE_KEYBINDINGS` / `provideNatTableKeybindings(...)` for app-wide defaults. The table warns in development when configured shortcuts conflict.

Resolution, lowest priority first:

1. The built-in defaults
2. `NAT_TABLE_KEYBINDINGS` (or `provideNatTableKeybindings(...)`)
3. The `[keybindings]` input on `<nat-table-surface>`

```ts
import { provideNatTableKeybindings } from 'ng-advanced-table';

providers: [
  provideNatTableKeybindings({
    rowActivate: 'Space',
    columnReorderLeft: 'Mod+ArrowLeft',
    columnReorderRight: 'Mod+ArrowRight'
  })
];
```

```html
<nat-table-surface [keybindings]="keybindings">
  <nat-grid [columns]="columns" [data]="rows" accessibleName="Keyboard demo table" />
</nat-table-surface>
```

```ts
readonly keybindings: NatTableKeybindings = {
  rowActivate: ['Enter', 'Space'],
  columnReorderLeft: 'Control+Shift+ArrowLeft',
  columnReorderRight: 'Control+Shift+ArrowRight'
};
```

## Shortcut names

Use `NatTableHotkeyA11y` when custom controls need shortcut names in their accessible names and `aria-keyshortcuts`. The directive writes the accessible name through the `accessibilityText.shortcutLabel` formatter. English reads `Sort (Shortcut: Control+Shift+ArrowLeft)`, so it follows the table's locale dictionary and any `accessibilityText` override on the table surface. Outside a table the English dictionary applies.

Selectors: `[natHotkeyA11y]`, `[natTableHotkeyA11y]`, and `[appHotkeyA11y]`.

```ts
import { NatTableHotkeyA11y } from 'ng-advanced-table';
```

```html
<button type="button" natHotkeyA11y="rowActivate">Acknowledge row</button>
<button type="button" natHotkeyA11y="columnReorderLeft" aria-label="Move column left">Move left</button>
```

Inside `<nat-grid>` or `<nat-table-surface>`, the directive uses that table's resolved keybindings. Outside a table it uses `NAT_TABLE_KEYBINDINGS` or the package defaults. It keeps an existing `aria-label` and updates the readout when that label or the bound shortcut changes.
