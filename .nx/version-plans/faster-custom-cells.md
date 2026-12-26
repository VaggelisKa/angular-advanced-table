---
ng-advanced-table: patch
---

Open `NatTable` faster when some columns show custom content. A custom cell no longer slows down the plain cells in its row, and `natTableCell` templates render with less work than before. Custom cells now carry only the inline styles their column needs, like text cells. The docs recommend cell templates over `flexRenderComponent(...)` for components in large tables.
