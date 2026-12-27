import { Component, DestroyRef, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

type Order = { id: string; status: string; total: number };

const id: ColumnDef<Order> = { accessorKey: 'id', header: 'Order' };
const status: ColumnDef<Order> = { accessorKey: 'status', header: 'Status' };
const total: ColumnDef<Order> = { accessorKey: 'total', header: 'Total' };

@Component({ selector: 'test-failing-destroy', template: '' })
class FailingDestroy {
  public constructor() {
    inject(DestroyRef).onDestroy(() => {
      throw new Error('not destroyed');
    });
  }
}

@Component({
  selector: 'test-failing-destroy-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns()" [data]="rows()" accessibleName="Orders" />
    </nat-table-surface>
  `
})
class FailingDestroyHost {
  public readonly rows = signal<Order[]>([{ id: 'a', status: 'new', total: 1 }]);
  public readonly columns = signal<ColumnDef<Order>[]>([id, { ...status, cell: (): typeof FailingDestroy => FailingDestroy }, total]);
}

describe('FEATURE: Static cells after an error in their old content', () => {
  describe('GIVEN: a cell whose content throws when it is destroyed', () => {
    describe('WHEN: the column changes to text and the table renders again', () => {
      it('THEN: it shows every column in order', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(FailingDestroyHost);
        const host = fixture.componentInstance;
        const texts = (): string[] =>
          queryAll(fixture, '[data-testid^="nat-table-cell-"]').map(({ textContent }) => textContent.trim());

        await fixture.whenStable();
        expect(texts()).toStrictEqual(['a', '', '1']);

        host.columns.set([id, status, total]);
        await expect(fixture.whenStable()).rejects.toThrow('not destroyed');

        host.rows.set([{ id: 'a', status: 'paid', total: 1 }]);
        await fixture.whenStable();
        expect(texts()).toStrictEqual(['a', 'paid', '1']);
      });
    });
  });
});
