---
ng-advanced-table: patch
---

Keep the content of a sub-header when its group gets another first row. In `NatGrid`, `NatTable` and `NatList`, an input in a `natTableSubHeader` template lost its text and focus when a sort, a filter or new data changed the first row of its group, because the sub-header was replaced along with that row. In a virtualized `NatGrid`, scrolling could also show the text typed for one group in the sub-header of another. A sub-header now stays for as long as its group is on screen. In a `NatList` without item navigation, an input in an item or a sub-header now also keeps focus when the item or the group moves.
