import { Component, computed, signal } from '@angular/core';

import { NatGrid, NatList, NatTable, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef, FlexRenderComponent } from 'ng-advanced-table';

import type { NatTableHeaderActionsOptions } from '../common/header-actions.type';
import { NatTableSurface } from '../feature/table-surface/table-surface';
import { withNatTableHeaderActions } from '../ui/table-header-actions/with-table-header-actions';

type Item = { id: string; rank: number };

@Component({ selector: 'nat-test-filter', template: '<input aria-label="Filter" data-testid="filter" />' })
class Filter {}

@Component({ selector: 'nat-test-editor', template: '<input aria-label="Rank" data-testid="editor" />' })
class Editor {}

const filterHeader = (): FlexRenderComponent<Filter> => flexRenderComponent(Filter);
const editorCell = (): FlexRenderComponent<Editor> => flexRenderComponent(Editor);

@Component({
  selector: 'nat-replaced-columns-host',
  imports: [NatGrid, NatList, NatTable, NatTableSurface],
  template: `
    <nat-table-surface enablePinning enableSorting>
      @switch (renderer()) {
        @case ('NatTable') {
          <nat-table [columns]="columns()" [data]="items" accessibleName="Items" />
        }
        @case ('NatGrid') {
          <nat-grid [columns]="columns()" [data]="items" accessibleName="Items" />
        }
        @case ('NatList') {
          <nat-list [columns]="columns()" [data]="items" accessibleName="Items" />
        }
      }
    </nat-table-surface>
  `
})
export class ReplacedColumnsHost {
  public readonly renderer = signal<'NatTable' | 'NatGrid' | 'NatList'>('NatTable');
  public readonly options = signal<NatTableHeaderActionsOptions>({});
  public readonly sharedFunctions = signal(true);
  public readonly title = signal('Id');
  protected readonly items: Item[] = [{ id: 'a', rank: 1 }];

  protected readonly columns = computed(() => {
    const shared = this.sharedFunctions();
    const columns: ColumnDef<Item>[] = [
      { accessorKey: 'id', header: this.title() },
      {
        accessorKey: 'rank',
        header: shared ? filterHeader : (): FlexRenderComponent<Filter> => flexRenderComponent(Filter),
        cell: shared ? editorCell : (): FlexRenderComponent<Editor> => flexRenderComponent(Editor),
        enableSorting: false,
        meta: { label: 'Rank' }
      }
    ];

    return withNatTableHeaderActions(columns, this.options());
  });
}
