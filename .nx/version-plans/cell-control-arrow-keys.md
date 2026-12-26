---
ng-advanced-table: patch
---

**Breaking:** An input, select, textarea, radio button or other control that uses the arrow keys now gets the arrow keys, Home and End while it has focus, in every cell of `NatGrid` and of `NatList` with `enableItemNavigation`: body cells, header cells and sub-headers. Before, these keys moved to another cell, or did nothing, so the text cursor or the selected option could not be moved with the keyboard. This follows the W3C grid pattern and what the docs already said.

What users notice: to go from such a control to the next row or column, press Escape first and then an arrow key. Arrow keys on a cell, and on a button, link or checkbox in a cell, still move through the grid.

Two smaller changes come with it. The column resize and reorder shortcuts no longer react to keys pressed in a control like this in a header. And a button with a role that uses the arrow keys, such as `role="combobox"`, no longer takes focus by itself when it is the only content of its cell. Press Enter to go into it, as with an input.
