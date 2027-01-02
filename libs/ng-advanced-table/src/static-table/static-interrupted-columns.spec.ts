import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { NatGrid } from '../table/table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { NatTable } from './static-table';

type Order = { id: string; team: string; total: number };

const orders = (first: number): Order[] =>
  ['a', 'b', 'c', 'd'].map((team, index) => ({ id: `order-${team}`, team, total: first + index }));

const shown = (records: Order[]): string[][] => records.map((order) => [`${order.total}`, order.team]);

const id: ColumnDef<Order> = { accessorKey: 'id', header: 'Code' };
const team: ColumnDef<Order> = { accessorKey: 'team', header: 'Team' };
const total: ColumnDef<Order> = { accessorKey: 'total', header: 'Total' };
const totalWithTone: ColumnDef<Order> = { ...total, meta: { cellTone: () => 'positive' } };

@Component({
  selector: 'test-interrupted-columns',
  imports: [NatGrid, NatTable, NatTableSubHeaderTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      @if (isGrid()) {
        <nat-grid [columns]="columns()" [data]="rows()" accessibleName="Orders" subHeaderColumn="team">
          <ng-template let-value="value" natTableSubHeader>{{ describe(value) }}</ng-template>
        </nat-grid>
      } @else {
        <nat-table [columns]="columns()" [data]="rows()" [immutableRows]="immutable()" accessibleName="Orders" subHeaderColumn="team">
          <ng-template let-value="value" natTableSubHeader>{{ describe(value) }}</ng-template>
        </nat-table>
      }
    </nat-table-surface>
  `
})
class InterruptedColumnsHost {
  public readonly isGrid = signal(false);
  public readonly immutable = signal(false);
  public readonly rows = signal(orders(1));
  public readonly columns = signal<ColumnDef<Order>[]>([id, team, total]);
  public readonly failing = signal('');

  protected describe(value: unknown): string {
    if (value === this.failing()) throw new Error(`No name for ${value as string}`);

    return `Team ${value as string}`;
  }
}

describe.each([
  { table: 'NatTable', isGrid: false, immutable: false },
  { table: 'NatTable', isGrid: false, immutable: true },
  { table: 'NatGrid', isGrid: true, immutable: false }
])('FEATURE: New columns after an interrupted update of $table with immutableRows=$immutable', ({ isGrid, immutable }) => {
  let fixture: ComponentFixture<InterruptedColumnsHost>;
  let host: InterruptedColumnsHost;

  const texts = (): string[][] =>
    queryAll(fixture, '[data-testid="nat-table-row"]').map((row) =>
      Array.from(row.querySelectorAll('[data-testid^="nat-table-cell-"]'), ({ textContent }) => textContent.trim())
    );
  const open = (columns: ColumnDef<Order>[]): void => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(InterruptedColumnsHost);
    host = fixture.componentInstance;
    host.isGrid.set(isGrid);
    host.immutable.set(immutable);
    host.columns.set(columns);
    fixture.detectChanges();
  };
  const interrupt = (): void => {
    host.failing.set('b');
    expect(() => {
      fixture.detectChanges();
    }).toThrow('No name for b');
    host.failing.set('');
  };

  describe('GIVEN: rows of text and an app template that failed in the last update', () => {
    it('WHEN: the next columns have a tone, THEN: each one shows its own values, also after the data changes', () => {
      open([id, team, total]);
      interrupt();

      host.columns.set([totalWithTone, team]);
      fixture.detectChanges();
      expect(texts()).toStrictEqual(shown(orders(1)));

      host.rows.set(orders(5));
      fixture.detectChanges();
      expect(texts()).toStrictEqual(shown(orders(5)));
    });

    it('WHEN: a signal of a column that is gone changes, THEN: the rows keep the values of the new columns', async () => {
      const unit = signal('EUR');

      open([{ ...id, cell: ({ row }): string => `${row.original.id} ${unit()}` }, team, total]);
      interrupt();

      host.columns.set([totalWithTone, team]);
      fixture.detectChanges();
      await fixture.whenStable();

      unit.set('USD');
      await fixture.whenStable();
      expect(texts()).toStrictEqual(shown(orders(1)));
    });
  });
});
