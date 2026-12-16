import { Component, computed, signal } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import type { NatTableQueryState } from 'ng-advanced-table';
import { NatTablePagination, NatTableScrollControl, NatTableSurface } from 'ng-advanced-table/components';
import type { NatTableAccessibilityScrollControlLabels } from 'ng-advanced-table/locale';

import { DEMO_ITEMS, demoItemColumns } from '../demo-data';

const PAGE_SIZE = 3;

@Component({
  selector: 'app-pagination',
  imports: [NatGrid, NatTableSurface, NatTablePagination, NatTableScrollControl],
  templateUrl: './pagination.html',
  styles: `
    :host {
      display: grid;
      gap: 32px;
    }

    .pagination-note {
      margin-bottom: 12px;
    }

    nat-table-scroll-control:not(.can-scroll-left, .can-scroll-right) {
      display: none;
    }

    nat-grid {
      position: relative;
    }

    nat-grid:has(+ .can-scroll-left)::before,
    nat-grid:has(+ .can-scroll-right)::after {
      position: absolute;
      z-index: 2;
      inset-block: 0;
      width: 22px;
      pointer-events: none;
      content: '';
    }

    nat-grid:has(+ .can-scroll-left)::before {
      left: 0;
      background: linear-gradient(to right, var(--sc-surface, Canvas), transparent);
    }

    nat-grid:has(+ .can-scroll-right)::after {
      right: 0;
      background: linear-gradient(to left, var(--sc-surface, Canvas), transparent);
    }
  `
})
export class Pagination {
  protected readonly data = DEMO_ITEMS;
  protected readonly columns = demoItemColumns;
  protected readonly pageSizeOptions = [3, 5, 10];

  protected readonly scrollLabels: NatTableAccessibilityScrollControlLabels = {
    scrollLeftAriaLabel: 'Show columns to the left',
    scrollRightAriaLabel: 'Show columns to the right',
    scrollPositionAriaLabel: 'Horizontal position',
    scrollPositionText: ({ percentageText }) => `Columns · ${percentageText}%`
  };

  protected readonly tableQuery = signal<Partial<NatTableQueryState>>({
    pagination: {
      pageIndex: 0,
      pageSize: PAGE_SIZE
    }
  });

  // Mixed Mode State & Computing
  protected readonly manualTableQuery = signal<Partial<NatTableQueryState>>({
    pagination: {
      pageIndex: 0,
      pageSize: PAGE_SIZE
    }
  });

  protected readonly manualData = computed(() => {
    const pageState = this.manualTableQuery().pagination ?? { pageIndex: 0, pageSize: PAGE_SIZE };
    const start = pageState.pageIndex * pageState.pageSize;

    return DEMO_ITEMS.slice(start, start + pageState.pageSize);
  });

  protected readonly manualPageCount = computed(() => {
    const pageState = this.manualTableQuery().pagination ?? { pageIndex: 0, pageSize: PAGE_SIZE };

    return Math.ceil(DEMO_ITEMS.length / pageState.pageSize);
  });
}
