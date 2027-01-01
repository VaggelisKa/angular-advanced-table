import { Component, signal } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { TestTableSurface } from './table-hosts.helper';

export type Order = { readonly id: string; readonly team: string; readonly total: number };

export const orders = (from: number, to: number): Order[] =>
  Array.from({ length: to - from }, (_, index) => {
    const number = from + index;

    return { id: `order-${number}`, team: number % 5 < 2 ? 'A' : 'B', total: number * 10 };
  });

@Component({ selector: 'test-note', template: `<input data-testid="note" />` })
class Note {}

export const columns: ColumnDef<Order>[] = [
  { accessorKey: 'id', header: 'Order', meta: { rowHeader: true } },
  { accessorKey: 'team', header: 'Team' },
  { accessorKey: 'total', header: 'Total', cell: ({ row }) => `${row.original.total} EUR` }
];

export const notes: ColumnDef<Order> = { id: 'team', header: 'Note', cell: () => flexRenderComponent(Note) };

@Component({
  selector: 'test-text-rows',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      @if (isGrid()) {
        <nat-grid [columns]="columns()" [data]="rows()" accessibleName="Orders" />
      } @else {
        <nat-table [columns]="columns()" [data]="rows()" accessibleName="Orders" />
      }
    </nat-table-surface>
  `
})
export class TextRows {
  public readonly isGrid = signal(false);
  public readonly rows = signal(orders(0, 6));
  public readonly columns = signal(columns);
  public readonly state = signal<Partial<NatTableUserState>>({});
}

@Component({
  selector: 'test-grid-in-cell',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Lines" />
    </nat-table-surface>
  `
})
export class GridInCell {
  public readonly state = signal<Partial<NatTableUserState>>({});
  protected readonly columns = columns;
  protected readonly rows = orders(0, 2);
}

export const grids: ColumnDef<Order> = { id: 'team', header: 'Lines', cell: () => flexRenderComponent(GridInCell) };
