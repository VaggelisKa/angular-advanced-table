# Styling

Use this reference for themes, density, cell alignment, semantic tones, and layout.

## Theme Contract

- Core is headless by default: it inherits page colors and system defaults, with no built-in stock theme.
- To use the stock theme, put `@import 'ng-advanced-table/components/theme.css';` at the top of `src/styles.css`, before any style rules.
- Use the public `--nat-table-*` CSS custom-property contract.
- Scope product themes on a wrapper around `<nat-table-surface>` or the table feature component. Wrapper tokens always win over the opt-in stock theme: only the exported stock `theme.css` declares public `--nat-table-*` defaults; component styles forward public tokens through internal `--sys-nat-table-*` fallback bridges.
- Do not set or reference internal `--sys-nat-table-*` variables.
- Canonical shape — copy this, then override more tokens as needed:

```html
<section class="orders-theme">
  <nat-table-surface>
    <nat-grid [data]="rows()" [columns]="columns" accessibleName="Orders" />
  </nat-table-surface>
</section>
```

```css
.orders-theme {
  --nat-table-color-text: #111827;
  --nat-table-color-accent: #2563eb;
  --nat-table-color-surface: #ffffff;
  --nat-table-header-background: #f9fafb;
}
```

- Keep overrides local unless you intentionally define a global table theme.
- Do not target private library classes.
- Do not use removed shorthand tokens such as `--text`, `--accent`, or `--surface`.

## Column And Cell Styling

- Prefer column metadata before CSS: `meta.align`, `meta.cellTone`, `meta.cellHeight`, and `meta.cellMaxLines`.
- Use `meta.align: 'end'` for numeric columns.
- Do not rely on semantic tone color alone.
- Use `cellMaxLines: Infinity` only when row height may grow, or when values are too short to wrap. Set it on every column of a large `NatTable` with short values, because its text rows then open faster.
- Keep row actions and compact utility columns explicitly sized through column sizing metadata.

## Layout

- Choose `columnSizingMode="fill"` when the table should stretch to the available width.
- Choose `columnSizingMode="fixed"` when configured column widths should drive horizontal scrolling.
- Pair wide fixed tables with `NatTableScrollControl` from `ng-advanced-table/components`.
- Avoid hiding headers, transforming rows, or changing internal display values.

## Consumer Components

- Style custom cells inside the cell component or design-system tokens.
- Keep focus indicators visible for custom buttons, menus, links, and inputs.
- Keep icons decorative only when the control already has visible text or an accessible name.
- Test pinned columns, row hover, selected rows, loading rows, empty rows, and error rows against the product theme.
