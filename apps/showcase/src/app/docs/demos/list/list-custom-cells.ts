import { CurrencyPipe } from '@angular/common';
import type { TemplateRef } from '@angular/core';
import { Component, computed, viewChild } from '@angular/core';

import type { ColumnDef, FlexRenderComponent } from 'ng-advanced-table';
import { NatList, flexRenderComponent } from 'ng-advanced-table';
import { NatTableSurface } from 'ng-advanced-table/components';

import { OrderStatusBadge } from '../../../ui/order-status-badge/order-status-badge';
import { LIST_DEMO_ROWS } from './list-demo-data';
import type { ListDemoOrder } from './list-demo-data';

@Component({
  selector: 'app-list-custom-cells',
  imports: [CurrencyPipe, NatList, NatTableSurface],
  templateUrl: './list-custom-cells.html',
  styleUrl: './list-custom-cells.css'
})
export class ListCustomCells {
  protected readonly rows = LIST_DEMO_ROWS;

  private readonly totalTemplate = viewChild<TemplateRef<unknown>>('totalTemplate');

  protected readonly columns = computed<ColumnDef<ListDemoOrder, unknown>[]>(() => [
    { accessorKey: 'customer', header: 'Customer', meta: { label: 'Customer' }, cell: (info): string => info.getValue<string>() },

    {
      accessorKey: 'status',
      header: 'Status',
      meta: { label: 'Status' },
      cell: (info): FlexRenderComponent<OrderStatusBadge> =>
        flexRenderComponent(OrderStatusBadge, { inputs: { status: info.getValue<ListDemoOrder['status']>() } })
    },

    {
      accessorKey: 'total',
      header: 'Total',
      meta: { label: 'Total' },
      cell: (): TemplateRef<unknown> | string => this.totalTemplate() ?? ''
    }
  ]);
}
