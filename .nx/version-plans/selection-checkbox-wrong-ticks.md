---
ng-advanced-table: patch
---

Selection checkboxes always show the real selection after a click. Before, a checkbox stayed ticked with nothing selected when row selection was off or the app did not accept the change, and quick clicks on two rows in single mode could leave both ticked. The select-all checkbox also keeps its partial state when the app does not accept the change. If an app accepts a selection later, for example after a server call, the tick now appears when `rowSelection` changes, not at the click.
