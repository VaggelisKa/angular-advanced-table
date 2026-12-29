import { Component } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

@Component({
  selector: 'test-inner-grid',
  imports: [NatGrid],
  template: `<nat-grid [columns]="columns" [data]="rows" accessibleName="Inner" />`
})
export class InnerGrid {
  protected readonly rows = [{ id: 'inner' }];
  protected readonly columns: ColumnDef<{ id: string }, unknown>[] = [{ id: 'inner', header: 'Inner', cell: () => 'Inner' }];
}

@Component({
  selector: 'test-two-buttons',
  template: `
    <button type="button">Edit</button>
    <button data-testid="second" type="button">Delete</button>
  `
})
export class TwoButtons {}
