import { Component, computed, signal } from '@angular/core';

import type { NatTableViewState } from 'ng-advanced-table';
import { NatList } from 'ng-advanced-table';
import { NatTableSurface, withNatTableSelectionColumn } from 'ng-advanced-table/components';

import { LIST_DEMO_COLUMNS, LIST_DEMO_ROWS } from './list-demo-data';

const SELECTION_COLUMN_ID = 'select';

// A list renders the header of a column without a static label as its field label, which would
// repeat the select-all checkbox in every item. Give the column a screen-reader-only label instead.
const selectionColumns = withNatTableSelectionColumn(LIST_DEMO_COLUMNS, { columnId: SELECTION_COLUMN_ID }).map((column) =>
  column.id === SELECTION_COLUMN_ID ? { ...column, meta: { ...column.meta, hiddenHeaderLabel: 'Select order' } } : column
);

@Component({
  selector: 'app-list-selection',
  imports: [NatList, NatTableSurface],
  templateUrl: './list-selection.html',
  styleUrl: './list-selection.css'
})
export class ListSelection {
  protected readonly rows = LIST_DEMO_ROWS;
  protected readonly columns = selectionColumns;

  protected readonly state = signal<Partial<NatTableViewState>>({});

  protected readonly selectedCount = computed(() => Object.values(this.state().rowSelection ?? {}).filter(Boolean).length);

  protected clearSelection(): void {
    this.state.update((current) => ({ ...current, rowSelection: {} }));
  }
}
