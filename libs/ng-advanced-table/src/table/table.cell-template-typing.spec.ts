import { Component, input, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NatTable } from './table';
import type { NatTableCellRef } from '../common/cell-template.type';
import type { ColumnDef } from '../common/table-features.type';
import { buildRows } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { natTableColumns } from '../utils/table-columns.util';

/** A shared cell component that declares its value type, as consumer design systems do. */
@Component({
  selector: 'test-number-cell',
  template: `<span data-testid="number-cell">{{ cell().getValue() + offset() }}</span>`
})
class NumberCell {
  public readonly cell = input.required<NatTableCellRef<Row, number>>();
  public readonly offset = input(0);
}

@Component({
  selector: 'test-status-cell',
  template: `<span data-testid="status-cell">{{ status() }}</span>`
})
class StatusCell {
  public readonly status = input.required<Row['status']>();
}

const typedColumns = [
  { accessorKey: 'name', header: 'Service', meta: { label: 'Service', rowHeader: true } },
  { accessorKey: 'status', header: 'Status', meta: { label: 'Status' } },
  { accessorKey: 'throughput', header: 'Throughput', meta: { label: 'Throughput' } },
  { id: 'doubled', accessorFn: (row: Row): number => row.throughput * 2, header: 'Doubled', meta: { label: 'Doubled' } }
] as const satisfies readonly ColumnDef<Row, unknown>[];

@Component({
  selector: 'test-typed-cell-template-host',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface, NumberCell, StatusCell],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns" [data]="rows" accessibleName="Operations">
        <ng-template [natTableCellOf]="columns" let-status natTableCell="status">
          <test-status-cell [status]="status" />
        </ng-template>
        <ng-template [natTableCellOf]="columns" let-cell="cell" let-value natTableCell="throughput">
          <test-number-cell [cell]="cell" [offset]="value" />
        </ng-template>
        <ng-template [natTableCellOf]="columns" let-cell="cell" natTableCell="doubled">
          <test-number-cell [cell]="cell" />
        </ng-template>
      </nat-table>
    </nat-table-surface>
  `
})
class TypedCellTemplateHost {
  protected readonly rows = buildRows(1);
  protected readonly columns = typedColumns;
}

const helperColumns = natTableColumns<Row>()([
  { accessorKey: 'name', header: 'Service', meta: { label: 'Service', rowHeader: true } },
  { accessorKey: 'throughput', header: 'Throughput', meta: { label: 'Throughput' } },
  { id: 'doubled', accessorFn: (row): number => row.throughput * 2, header: 'Doubled', meta: { label: 'Doubled' } }
]);

@Component({
  selector: 'test-helper-cell-template-host',
  imports: [NatTable, NatTableCellTemplate, TestTableSurface, NumberCell],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns" [data]="rows" accessibleName="Operations">
        <ng-template [natTableCellOf]="columns" let-cell="cell" natTableCell="throughput">
          <test-number-cell [cell]="cell" />
        </ng-template>
        <ng-template [natTableCellOf]="columns" let-cell="cell" let-value natTableCell="doubled">
          <test-number-cell [cell]="cell" [offset]="value" />
        </ng-template>
      </nat-table>
    </nat-table-surface>
  `
})
class HelperCellTemplateHost {
  protected readonly rows = buildRows(1);
  protected readonly columns = helperColumns;
}

describe('FEATURE: typed natTableCell context', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });

  describe('GIVEN: column definitions with literal ids bound through natTableCellOf', () => {
    describe('WHEN: the cell templates bind the cell and value to typed cell components', () => {
      it('THEN: it renders each column value through its typed component', async () => {
        const fixture = TestBed.createComponent(TypedCellTemplateHost);
        const [row] = buildRows(1);

        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="status-cell"]').map((cell) => cell.textContent)).toStrictEqual([row.status]);
        expect(queryAll(fixture, '[data-testid="number-cell"]').map((cell) => cell.textContent)).toStrictEqual([
          String(row.throughput * 2),
          String(row.throughput * 2)
        ]);
      });
    });
  });

  describe('GIVEN: column definitions declared with natTableColumns', () => {
    describe('WHEN: the cell templates bind the cell and value to typed cell components', () => {
      it('THEN: it renders through the components without a cast', async () => {
        const fixture = TestBed.createComponent(HelperCellTemplateHost);
        const [row] = buildRows(1);

        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="number-cell"]').map((cell) => cell.textContent)).toStrictEqual([
          String(row.throughput),
          String(row.throughput * 4)
        ]);
      });
    });
  });
});
