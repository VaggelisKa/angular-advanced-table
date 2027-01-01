---
ng-advanced-table: patch
---

A cell of `NatGrid` or `NatTable` whose callback switches between `flexRenderComponent(Badge, { inputs })` and the bare `Badge` no longer shows the inputs of the other form. The cell now starts with a new component at each switch, as in TanStack's `flexRender`, so the state of the old component and focus inside it are lost. To keep the component, always return the same form.
