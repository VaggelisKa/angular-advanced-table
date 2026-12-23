---
ng-advanced-table: minor
---

Bind a component's `value` input directly to a column accessor with `meta.staticValueComponent` on `NatTable`. Rows with unchanged primitive values can skip rendering. Pair it with `immutableRows` to also skip reading unchanged records. Projected templates and custom cell renderers still take precedence. Restore the original cells when an immutable record is republished after a replacement getter throws.
