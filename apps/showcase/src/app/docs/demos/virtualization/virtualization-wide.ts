import { Component, signal } from '@angular/core';

import { NatGrid } from 'ng-advanced-table';
import type { ColumnDef, NatTableViewState } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';

import { integerFormatter } from '../../../mock-order/mock-order.util';
import { DemoLayout } from '../../../ui';

type ProductSales = { readonly id: string; readonly name: string; readonly seed: number };

const PRODUCTS: ProductSales[] = Array.from({ length: 10_000 }, (_, index) => ({
  id: `product-${index + 1}`,
  name: `Product ${index + 1}`,
  seed: index + 1
}));

const unitsSold = ({ seed }: ProductSales, week: number): number => 40 + ((seed * 37 + week * week * 11) % 460);

@Component({
  selector: 'app-virtualization-wide',
  imports: [DemoLayout, NatGrid, NatTableSurface, NatTableVirtualize],
  styles: `
    nat-table-surface {
      --nat-table-height: 24rem;
    }
  `,
  template: `
    <app-demo-layout data-testid="virtualization-wide-demo">
      <nat-table-surface [enablePinning]="true" [stickyHeader]="true" [(state)]="tableState" columnSizingMode="fixed">
        <nat-grid
          [columns]="columns"
          [data]="rows"
          [natTableVirtualize]="{ rowHeight: 44 }"
          accessibleName="Units sold per week"
          data-testid="virtualization-wide-table" />
      </nat-table-surface>
    </app-demo-layout>
  `
})
export class VirtualizationWide {
  protected readonly rows = PRODUCTS;
  protected readonly tableState = signal<Partial<NatTableViewState>>({ columnPinning: { start: ['name'], end: [] } });

  protected readonly columns: ColumnDef<ProductSales, unknown>[] = [
    {
      accessorKey: 'name',
      header: 'Product',
      size: 160,
      meta: { label: 'Product', rowHeader: true, cellMaxLines: 1 }
    },
    ...Array.from(
      { length: 52 },
      (_, index): ColumnDef<ProductSales, unknown> => ({
        id: `week-${index + 1}`,
        header: `Week ${index + 1}`,
        size: 110,
        accessorFn: (product) => unitsSold(product, index + 1),
        meta: { label: `Week ${index + 1}`, align: 'end', cellMaxLines: 1 },
        cell: (info) => integerFormatter.format(info.getValue<number>())
      })
    )
  ];
}
