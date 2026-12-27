import { Component, signal } from '@angular/core';

import type { NatTableQueryState } from 'ng-advanced-table';
import { NatList } from 'ng-advanced-table';
import { NatTableColumnVisibility, NatTablePagination, NatTableSurface } from 'ng-advanced-table/components';

import { LIST_DEMO_COLUMNS, buildListDemoRows } from './list-demo-data';

const PAGE_SIZE = 5;

@Component({
  selector: 'app-list-controls',
  imports: [NatList, NatTableColumnVisibility, NatTablePagination, NatTableSurface],
  templateUrl: './list-controls.html',
  styles: `
    :host {
      display: block;
    }
  `
})
export class ListControls {
  protected readonly rows = buildListDemoRows(23);
  protected readonly columns = LIST_DEMO_COLUMNS;
  protected readonly pageSizeOptions = [PAGE_SIZE, 10, 20];

  // Seeded so that the page-size control and the rendered page agree from the first paint: the
  // engine defaults to 10 while the select shows its first option.
  protected readonly query = signal<Partial<NatTableQueryState>>({
    pagination: { pageIndex: 0, pageSize: PAGE_SIZE }
  });
}
