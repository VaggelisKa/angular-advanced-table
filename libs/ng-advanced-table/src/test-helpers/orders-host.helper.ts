import { Component, DestroyRef, Directive, inject, signal } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { NatTableRowIdGetter } from '../common/row.type';
import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import type { NatTableDataStatus } from '../common/table-status.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { TestTableSurface } from './table-hosts.helper';

export type Order = { readonly id: string; readonly team: string; readonly total: number };

export const order = (number: number): Order => ({ id: `order-${number}`, team: number % 5 < 2 ? 'A' : 'B', total: number * 10 });

export const orders = (from: number, to: number): Order[] => Array.from({ length: to - from }, (_, index) => order(from + index));

@Component({ selector: 'test-note', template: `<input data-testid="note" />` })
class Note {}

/** State of the app without an element of its own. */
@Directive({ selector: '[testDraft]' })
export class Draft {
  public static readonly open = new Set<Draft>();

  public constructor() {
    Draft.open.add(this);
    inject(DestroyRef).onDestroy(() => Draft.open.delete(this));
  }
}

export const columns: ColumnDef<Order>[] = [
  { accessorKey: 'id', header: 'Order', meta: { rowHeader: true } },
  { accessorKey: 'team', header: 'Team' },
  { accessorKey: 'total', header: 'Total', cell: ({ row }) => `${row.original.total} EUR` }
];

export const notes: ColumnDef<Order> = { id: 'note', header: 'Note', cell: () => flexRenderComponent(Note) };

@Directive({ selector: '[testPager]' })
class TestPager {
  public constructor() {
    inject(NatTableService).registerPagination();
  }
}

@Component({
  selector: 'test-orders',
  imports: [Draft, NatGrid, NatTable, NatTableCellTemplate, NatTableSubHeaderTemplate, TestPager, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      @if (isPaged()) {
        <span testPager></span>
      }
      @if (isGrid()) {
        <nat-grid
          [columns]="columns()"
          [data]="rows()"
          [dataStatus]="status()"
          [getRowId]="getRowId()"
          [subHeaderColumn]="group()"
          accessibleName="Orders"
          enableRowSelection
          (rowActivate)="activated.push($event.rowData)">
          @if (hasDrafts()) {
            <ng-template let-value natTableCell="team">{{ value }}<ng-container testDraft /></ng-template>
          }
          @if (hasButtons()) {
            <ng-template let-row="row" natTableCell="team">
              <button data-testid="open" type="button" (click)="opened.push(row.original)">Open</button>
            </ng-template>
          }
          <ng-template let-value="value" natTableSubHeader>{{ name(value) }}</ng-template>
        </nat-grid>
      } @else {
        <nat-table
          [columns]="columns()"
          [data]="rows()"
          [dataStatus]="status()"
          [getRowId]="getRowId()"
          [immutableRows]="isImmutable()"
          [subHeaderColumn]="group()"
          accessibleName="Orders"
          enableRowSelection
          (rowActivate)="activated.push($event.rowData)">
          @if (hasDrafts()) {
            <ng-template let-value natTableCell="team">{{ value }}<ng-container testDraft /></ng-template>
          }
          @if (hasButtons()) {
            <ng-template let-row="row" natTableCell="team">
              <button data-testid="open" type="button" (click)="opened.push(row.original)">Open</button>
            </ng-template>
          }
          <ng-template let-value="value" natTableSubHeader>{{ name(value) }}</ng-template>
        </nat-table>
      }
    </nat-table-surface>
  `
})
export class Orders {
  public readonly isGrid = signal(false);
  public readonly isPaged = signal(false);
  public readonly hasDrafts = signal(false);
  public readonly hasButtons = signal(false);
  public readonly isImmutable = signal(false);
  public readonly rows = signal(orders(0, 6));
  public readonly columns = signal(columns);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly status = signal<NatTableDataStatus>('success');
  public readonly group = signal<string | undefined>(undefined);
  public readonly getRowId = signal<NatTableRowIdGetter<Order> | undefined>(undefined);
  /** The group whose name throws an error. */
  public readonly failing = signal('');
  public readonly activated: unknown[] = [];
  public readonly opened: unknown[] = [];

  protected name(group: unknown): string {
    if (group === this.failing()) throw new Error(`No name for ${group as string}`);

    return group as string;
  }
}
