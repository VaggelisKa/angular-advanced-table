import { Component, DestroyRef, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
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
    let fixture: ComponentFixture<FailingDestroyHost>;

    const texts = (): string[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]').map(({ textContent }) => textContent.trim());

    const show = async (columns: ColumnDef<Order>[]): Promise<void> => {
      fixture.componentInstance.columns.set(columns);
      await fixture.whenStable();
    };

    beforeEach(async () => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      fixture = TestBed.createComponent(FailingDestroyHost);
      await fixture.whenStable();
    });

    describe('WHEN: the column changes to text and the table renders again', () => {
      it('THEN: it shows every column in order', async () => {
        expect(texts()).toStrictEqual(['a', '', '1']);
        await expect(show([id, status, total])).rejects.toThrow('not destroyed');

        fixture.componentInstance.rows.set([{ id: 'a', status: 'paid', total: 1 }]);
        await fixture.whenStable();
        expect(texts()).toStrictEqual(['a', 'paid', '1']);
      });
    });

    describe('WHEN: a change removes the column with two others and they come back', () => {
      it('THEN: it shows every column in order', async () => {
        await expect(show([total])).rejects.toThrow('not destroyed');
        await show([total, status, id]);
        expect(texts()).toStrictEqual(['1', 'new', 'a']);
      });
    });
  });
});
