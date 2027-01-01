import { Component, ViewEncapsulation, signal } from '@angular/core';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable, NatTableCellTemplate } from 'ng-advanced-table';
import { NatTablePager, NatTablePagination, NatTableSurface, withNatTableHeaderActions } from 'ng-advanced-table/components';
import { NatTableVirtualize } from 'ng-advanced-table/virtualization';

type Order = { readonly id: string; readonly name: string; readonly note: string };

const orders = Array.from(
  { length: 40 },
  (_, index): Order => ({ id: `${index + 1}`, name: `Order ${index + 1}`, note: `${index + 1}` })
);

const orderId = ({ id }: Order): string => id;

@Component({
  selector: 'app-root',
  imports: [NatGrid, NatList, NatTable, NatTableCellTemplate, NatTablePager, NatTablePagination, NatTableSurface, NatTableVirtualize],
  encapsulation: ViewEncapsulation.ShadowDom,
  template: `
    <button data-testid="reverse-columns" type="button" (click)="columnOrder.set(['note', 'name', 'id'])">Reverse columns</button>
    <button data-testid="pin-note" type="button" (click)="pinned.set(['note'])">Pin note</button>
    <button data-testid="move-row" type="button" (click)="rows.set(movedRows)">Move third row</button>
    <button data-testid="remove-row" type="button" (click)="rows.set(fewerRows)">Remove third row</button>
    <nat-table-surface
      [attr.data-layout]="pinned() + ' | ' + columnOrder() + ' | ' + rows()[2].id"
      [initialState]="{ pagination: { pageIndex: 0, pageSize: 10 } }"
      [state]="{ columnOrder: columnOrder(), columnPinning: { start: pinned(), end: [] } }"
      data-testid="surface"
      enableSorting>
      @switch (renderer) {
        @case ('NatTable') {
          <nat-table [columns]="columns" [data]="rows()" [getRowId]="getRowId" accessibleName="Orders">
            <ng-template let-id natTableCell="note"><input [attr.data-testid]="'note-' + id" aria-label="Note" /></ng-template>
          </nat-table>
        }
        @case ('NatGrid') {
          <nat-grid [columns]="columns" [data]="rows()" [getRowId]="getRowId" accessibleName="Orders">
            <ng-template let-id natTableCell="note"><input [attr.data-testid]="'note-' + id" aria-label="Note" /></ng-template>
          </nat-grid>
        }
        @case ('virtual NatGrid') {
          <nat-grid
            [columns]="columns"
            [data]="rows()"
            [getRowId]="getRowId"
            [natTableVirtualize]="{ rowHeight: 44 }"
            accessibleName="Orders">
            <ng-template let-id natTableCell="note"><input [attr.data-testid]="'note-' + id" aria-label="Note" /></ng-template>
          </nat-grid>
        }
        @default {
          <nat-list [columns]="columns" [data]="rows()" [getRowId]="getRowId" accessibleName="Orders">
            <ng-template let-id natTableCell="note"><input [attr.data-testid]="'note-' + id" aria-label="Note" /></ng-template>
          </nat-list>
        }
      }
      @if (isPaged) {
        <nat-table-pager />
      }
    </nat-table-surface>
    <nat-table-surface [initialState]="{ pagination: { pageIndex: 0, pageSize: 10 } }">
      <nat-table [columns]="columns" [data]="pagedRows" accessibleName="Paged orders" />
      <nat-table-pager />
      <nat-table-pagination />
    </nat-table-surface>
  `,
  styles: `
    nat-grid {
      --nat-table-height: 400px;
    }
  `
})
export class ShadowRootFixture {
  protected readonly renderer = new URLSearchParams(location.search).get('renderer');
  protected readonly isPaged = new URLSearchParams(location.search).has('paged');
  protected readonly columnOrder = signal(['id', 'name', 'note']);
  protected readonly pinned = signal<string[]>([]);
  protected readonly rows = signal(orders);
  protected readonly movedRows = [orders[2], ...orders.toSpliced(2, 1)];
  protected readonly fewerRows = orders.toSpliced(2, 1);
  protected readonly pagedRows = orders.slice(0, 20);
  protected readonly columns: readonly ColumnDef<Order, unknown>[] = withNatTableHeaderActions<Order>([
    { accessorKey: 'id', header: 'Id', size: 160 },
    { accessorKey: 'name', header: 'Name', size: 160 },
    { accessorKey: 'note', header: 'Note', size: 220 }
  ]);

  protected readonly getRowId = orderId;
}
