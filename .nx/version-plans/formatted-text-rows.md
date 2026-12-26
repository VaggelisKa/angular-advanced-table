---
ng-advanced-table: patch
---

Open and update `NatTable` faster when `cell` callbacks return text, such as a formatted number or date. These cells now render like plain text cells. A row changes to general cells while one of its callbacks returns a component or a template. To pick the faster rows, the table calls each callback once more for up to five rows when rows or a column first appear, also for hidden columns. In Safari 26 and older, the scroll position stays when rows switch between text and other content.
