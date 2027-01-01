---
ng-advanced-table: patch
---

A button with `natHotkeyA11y` keeps both your `aria-label` and the shortcut in its name. The shortcut went missing when the app set the label to the name the button already had, or removed it. A label bound with `[attr.aria-label]` was replaced by the button's text on first render, and when it changed together with the shortcut. Server-rendered HTML now has your label without the shortcut; the browser adds it after hydration.
