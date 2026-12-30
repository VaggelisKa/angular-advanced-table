import { Component, computed, signal } from '@angular/core';

import { NatGrid, NatTable, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

import { NatTableSurface } from '../feature/table-surface/table-surface';
import { withNatTableHeaderActions } from '../ui/table-header-actions/with-table-header-actions';

type Item = { id: string; rank: number };

@Component({ selector: 'nat-test-filter', template: '<input aria-label="Filter" data-testid="filter" />' })
class Filter {}

@Component({
  selector: 'nat-replaced-columns-host',
  imports: [NatGrid, NatTable, NatTableSurface],
  template: `
    <nat-table-surface enablePinning enableSorting>
      @if (grid()) {
        <nat-grid [columns]="columns()" [data]="items" accessibleName="Items" />
      } @else {
        <nat-table [columns]="columns()" [data]="items" accessibleName="Items" />
      }
    </nat-table-surface>
  `
})
export class ReplacedColumnsHost {
  public readonly grid = signal(false);
  public readonly pinning = signal(true);
  public readonly fill = signal(false);
  protected readonly items: Item[] = [{ id: 'a', rank: 1 }];

  protected readonly columns = computed(() => {
    const columns: ColumnDef<Item>[] = [
      { accessorKey: 'id', header: 'Id' },
      { accessorKey: 'rank', header: () => flexRenderComponent(Filter), enableSorting: false, meta: { label: 'Rank' } }
    ];

    return withNatTableHeaderActions(columns, { enableColumnPinActions: this.pinning(), sortButtonFill: this.fill() });
  });
}
