import { Component, DestroyRef, Directive, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { NatTableRowRenderStrategy, NatTableVirtualItem } from '../common/row-render-strategy.type';
import type { CellContext, ColumnDef } from '../common/table-features.type';
import { NatTableRowRenderStrategyRegistry } from '../domain-logic/table-row-render-strategy.service';
import { NatTableService } from '../domain-logic/table.service';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatGrid } from './table';

type Order = { id: string; team: string; total: number };

const orders = (count: number): Order[] =>
  Array.from({ length: count }, (_, index) => ({ id: `order-${index}`, team: index < 2 ? 'A' : 'B', total: index }));

const items = signal<readonly NatTableVirtualItem[]>([]);
const rowCount = signal<number | null>(null);

const show = (...indexes: number[]): void => items.set(indexes.map((index) => ({ index, start: index * 40, end: index * 40 + 40 })));

@Directive({ selector: 'nat-grid[testOrderWindow]' })
class TestOrderWindow {
  public constructor() {
    const strategy: NatTableRowRenderStrategy = { items, totalSize: signal(400), rowHeight: signal(40), logicalRowCount: rowCount };

    inject(DestroyRef).onDestroy(inject(NatTableRowRenderStrategyRegistry).register(strategy));
  }
}

@Component({
  selector: 'test-windowed-orders',
  imports: [NatGrid, TestOrderWindow],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows()" accessibleName="Orders" testOrderWindow />`
})
class WindowedOrders {
  public readonly rows = signal<Order[]>([]);
  public readonly format = vi.fn((info: CellContext<Order>) => `€ ${info.getValue<number>()}`);
  protected readonly columns: ColumnDef<Order>[] = [
    { accessorKey: 'id', header: 'Order' },
    { accessorKey: 'total', header: 'Total', cell: this.format }
  ];
}

@Component({
  selector: 'test-grouped-orders',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-grid [columns]="columns" [data]="rows()" [subHeaderColumn]="group()" accessibleName="Orders" />
    </nat-table-surface>
  `
})
class GroupedOrders {
  public readonly rows = signal(orders(4));
  public readonly group = signal<string | undefined>('team');
  protected readonly columns: ColumnDef<Order>[] = [
    { accessorKey: 'id', header: 'Order' },
    { accessorKey: 'team', header: 'Team' }
  ];
}

const bodyRows = (fixture: ComponentFixture<unknown>): HTMLElement[] =>
  queryAll(fixture, '[data-testid="nat-table-body"]').flatMap((body) => [...body.children] as HTMLElement[]);

const spacer = 'nat-table-virtual-spacer';
const header = 'nat-table-sub-header-row';

const describeRow = ({ classList, dataset }: HTMLElement): string =>
  [dataset['rowId'] ?? dataset['testid'], ...['is-last', 'before-group'].filter((name) => classList.contains(name))].join(' ');

describe('FEATURE: The rows of a grid as one list', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  describe('GIVEN: a grid that starts with rows that are still loading', () => {
    beforeEach(() => {
      show(0, 1, 2);
      rowCount.set(10);
    });

    describe('WHEN: the records arrive and another row enters the window', () => {
      it('THEN: it only formats the row that enters', async () => {
        const fixture = TestBed.createComponent(WindowedOrders);
        const { format, rows } = fixture.componentInstance;

        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-row-placeholder"]')).toHaveLength(3);

        rows.set(orders(10));
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-cell-total"]').map((cell) => cell.textContent)).toStrictEqual([
          ' € 0 ',
          ' € 1 ',
          ' € 2 '
        ]);

        format.mockClear();
        show(1, 2, 3);
        await fixture.whenStable();

        expect(format.mock.calls.map(([{ row }]) => row.id)).toStrictEqual(['order-3']);
        expect(bodyRows(fixture).map(describeRow)).toStrictEqual([spacer, 'order-1', 'order-2', 'order-3', spacer]);
      });
    });
  });

  describe('GIVEN: a window with a gap in it', () => {
    describe('WHEN: it shows rows from the middle, and then the end', () => {
      it('THEN: the space around the rows is no row of the grid, and only the end has a last row', async () => {
        show(2, 3, 6);
        rowCount.set(null);

        const fixture = TestBed.createComponent(WindowedOrders);
        const { format, rows } = fixture.componentInstance;

        rows.set(orders(10));
        await fixture.whenStable();

        expect(bodyRows(fixture).map(describeRow)).toStrictEqual([spacer, 'order-2', 'order-3', spacer, 'order-6', spacer]);
        expect(format.mock.calls.map(([{ row }]) => row.id)).toStrictEqual(['order-2', 'order-3', 'order-6']);

        for (const row of queryAll(fixture, `[data-testid="${spacer}"]`)) {
          expect(row.getAttribute('role')).toBe('presentation');
          expect(row.getAttribute('aria-hidden')).toBe('true');
          expect(
            ['ngGridRow', 'aria-rowindex', 'aria-selected', 'data-row-index'].filter((name) => row.hasAttribute(name))
          ).toStrictEqual([]);
        }

        const [, , kept] = bodyRows(fixture);

        show(3, 8, 9);
        await fixture.whenStable();

        expect(bodyRows(fixture).map(describeRow)).toStrictEqual([spacer, 'order-3', spacer, 'order-8', 'order-9 is-last']);
        expect(bodyRows(fixture)[1]).toBe(kept);
      });
    });
  });

  describe('GIVEN: a grid with groups', () => {
    describe('WHEN: rows are added and the groups go away', () => {
      it('THEN: the rows at the end of a group and of the table are marked', async () => {
        const fixture = TestBed.createComponent(GroupedOrders);
        const { group, rows } = fixture.componentInstance;
        const shown = async (): Promise<string[]> => {
          await fixture.whenStable();

          return bodyRows(fixture).map(describeRow);
        };

        expect(await shown()).toStrictEqual([header, 'order-0', 'order-1 before-group', header, 'order-2', 'order-3 is-last']);

        rows.set(orders(5));
        expect(await shown()).toStrictEqual([
          header,
          'order-0',
          'order-1 before-group',
          header,
          'order-2',
          'order-3',
          'order-4 is-last'
        ]);

        group.set(undefined);
        expect(await shown()).toStrictEqual(['order-0', 'order-1', 'order-2', 'order-3', 'order-4 is-last']);
      });

      it('THEN: a row keeps the classes that the app added to it', async () => {
        const fixture = TestBed.createComponent(GroupedOrders);

        await fixture.whenStable();

        const last = bodyRows(fixture).at(-1);

        last?.classList.add('app-highlight');
        fixture.componentInstance.rows.set(orders(5));
        await fixture.whenStable();

        expect([...(last?.classList ?? [])]).toStrictEqual(['data-row', 'app-highlight']);
      });
    });
  });
});
