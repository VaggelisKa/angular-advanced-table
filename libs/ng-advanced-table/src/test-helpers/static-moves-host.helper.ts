import type { OnChanges } from '@angular/core';
import { Component, Directive, ElementRef, inject, input, signal, viewChild } from '@angular/core';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTable } from '../static-table/static-table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

type Item = { id: string; rank: number; [field: string]: string | number };

export const columns = (count: number): ColumnDef<Item>[] =>
  ['id', 'rank', ...Array.from({ length: count - 2 }, (_, index) => `v${index}`)].map((accessorKey) => ({
    accessorKey,
    header: accessorKey,
    size: 120,
    meta: { rowHeader: accessorKey === 'id' }
  }));

@Directive({ selector: 'input[blurOnLock]' })
class BlurOnLock implements OnChanges {
  public readonly blurOnLock = input.required<boolean>();

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  public ngOnChanges(): void {
    if (this.blurOnLock()) this.element.blur();
  }
}

@Component({
  selector: 'test-static-moves',
  imports: [NatTable, TestTableSurface, NatTableCellTemplate, BlurOnLock],
  template: `
    <nat-table-surface [state]="state()" columnSizingMode="fixed">
      <nat-table
        [columns]="fields()"
        [data]="items()"
        [immutableRows]="immutable()"
        [subHeaderColumn]="group()"
        [subHeaderLayout]="layout()"
        accessibleName="Items"
        enableRowSelection>
        @if (edit()) {
          <ng-template let-position="rowIndex" let-value natTableCell="rank">
            <input
              [attr.aria-label]="position"
              [blurOnLock]="value === -1"
              [readOnly]="value === -1"
              [value]="value"
              data-testid="rank-editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
    <button data-testid="outside" type="button">Continue</button>
  `
})
export class MoveHost {
  public readonly renderer = viewChild.required<NatTable<Item>>(NatTable);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly fields = signal(columns(2));
  public readonly items = signal<Item[]>([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 1 },
    { id: 'c', rank: 2 }
  ]);

  public readonly layout = signal<'cells' | 'colspan'>('colspan');
  public readonly group = signal<string | undefined>(undefined);
  public readonly edit = signal(false);
  public readonly immutable = signal(false);
}
