import { Component, signal, viewChild } from '@angular/core';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatTable } from '../static-table/static-table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Item = { id: string; amount: unknown; category: string; details?: { label: string } };

export const idColumn: ColumnDef<Item> = { accessorKey: 'id', header: 'Code', meta: { label: 'Code', rowHeader: true } };

export const amountColumn: ColumnDef<Item> = { accessorKey: 'amount', header: 'Amount', sortFn: 'basic' };

export const categoryColumn: ColumnDef<Item> = {
  accessorKey: 'category',
  header: 'Category',
  filterFn: (row, id, value) => row.getValue(id) === value
};

@Component({
  selector: 'test-plain-table',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="sizing()" [direction]="direction()" [state]="state()">
      @if (mounted()) {
        <nat-table
          [caption]="caption()"
          [columns]="columns()"
          [data]="items()"
          [subHeaderColumn]="group()"
          accessibleName="Stock"
          enableRowSelection
          subHeaderLayout="cells">
          @switch (projected()) {
            @case ('id') {
              <ng-template let-cell="cell" let-i="rowIndex" let-value natTableCell="id">{{ cell.id }}/{{ i }}/{{ value }}</ng-template>
            }
            @case ('amount') {
              <ng-template let-cell="cell" let-i="rowIndex" let-value natTableCell="amount"
                >{{ cell.id }}/{{ i }}/{{ value }}</ng-template
              >
            }
            @case ('category') {
              <ng-template let-cell="cell" let-i="rowIndex" let-value natTableCell="category"
                >{{ cell.id }}/{{ i }}/{{ value }}</ng-template
              >
            }
          }
        </nat-table>
      }
    </nat-table-surface>
  `
})
export class PlainTableHost {
  public readonly mounted = signal(true);
  public readonly surface = viewChild.required(TestTableSurface, { read: NatTableService });
  public readonly renderer = viewChild.required<NatTable<Item>>(NatTable);
  public readonly items = signal<Item[]>([{ id: 'one', amount: 0, category: 'A' }]);
  public readonly columns = signal<ColumnDef<Item>[]>([idColumn, amountColumn, categoryColumn]);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly group = signal<string | undefined>(undefined);
  public readonly projected = signal<string | undefined>(undefined);
  public readonly caption = signal<string | undefined>(undefined);
  public readonly sizing = signal<'fill' | 'fixed'>('fill');
  public readonly direction = signal<'ltr' | 'rtl'>('ltr');
}
