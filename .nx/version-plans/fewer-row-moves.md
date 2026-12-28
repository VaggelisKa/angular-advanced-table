---
ng-advanced-table: patch
---

Move fewer rows when `NatTable` gets a new order. If several rows went up at once, every row above them was taken out of the page and put back, and web components in those rows started again. Now only the rows that change their place among the others are taken out, so the rest keep their focus, text selection and open popovers. An update that moves most of the rows works as before.
