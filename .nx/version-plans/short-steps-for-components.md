---
ng-advanced-table: patch
---

Keep the page responsive with `natTableFirstRows` when many rows with custom cells open, move or get new values. New values and new orders of these rows used to show in one go, which could freeze the page for more than a second with slow components. Now new values start with the rows in view, a sort starts with the rows from the top down to the ones in view, and the other rows follow in short steps, sized by how long the rows take. Every row stays on the page meanwhile, so focus and drafts survive. The last row can be ready later than before.
