---
ng-advanced-table: patch
---

Focus and typed text no longer disappear when an app rebuilds its columns, for example in a `computed()`. A component that a `cell` or `header` callback returns now stays in `NatGrid`, `NatTable` and `NatList`, and gets the inputs and outputs of the new callback. That also keeps an open column menu open and the focus on sort buttons and selection checkboxes. Before, the table built a new component each time.

If your app rebuilds its columns to reset such a component, give `flexRenderComponent` another `key` instead. The table still builds a new component when the new callback returns another component class, leaves out an input that was set before, or passes another `injector`, `bindings` or `directives`.
