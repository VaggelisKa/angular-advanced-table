import { Component, signal, viewChild } from '@angular/core';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTable } from '../static-table/static-table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Product = { id: string; price: number; [field: string]: unknown };

export const fields = ['id', 'price', ...Array.from({ length: 10 }, (_, index) => `field${index}`)];

export const columns: ColumnDef<Product>[] = fields.map((accessorKey) => ({
  accessorKey,
  header: accessorKey,
  size: 132,
  meta: { rowHeader: accessorKey === 'id' }
}));

export const products = (count: number): Product[] =>
  Array.from({ length: count }, (_, index) => ({
    ...Object.fromEntries(fields.map((field) => [field, index])),
    id: `item-${index}`,
    price: index
  }));

@Component({
  selector: 'test-static-row-host',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="sizing()" [locale]="locale()" [state]="state()">
      <nat-table
        [columns]="columns()"
        [data]="rows()"
        [enableRowSelection]="selectable()"
        [immutableRows]="immutable()"
        [subHeaderColumn]="group()"
        accessibleName="Prices"
        (rowActivate)="activated = $event.rowData">
        @if (editor()) {
          <ng-template let-index="rowIndex" let-value natTableCell="price">
            <input [attr.aria-label]="index" [value]="value" data-testid="price-editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
export class StaticRowHost {
  public readonly renderer = viewChild.required<NatTable<Product>>(NatTable);
  public readonly rows = signal(products(3));
  public readonly columns = signal(columns);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly sizing = signal<'fill' | 'fixed'>('fixed');
  public readonly locale = signal('en');
  public readonly group = signal<string | undefined>(undefined);
  public readonly selectable = signal(true);
  public readonly immutable = signal(true);
  public readonly editor = signal(false);
  public activated?: Product;
}
