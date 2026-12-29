import { NatGrid, NatTable } from 'ng-advanced-table';
import type { Cell, NatTableCellTemplateContext, Row } from 'ng-advanced-table';

type Order = { readonly id: string; readonly status: string };

/** Apps that extend a renderer compile against its protected members, so a changed signature fails this file. */
export class ExtendedGrid extends NatGrid<Order> {
  protected override getCellTemplateContext(cell: Cell<Order>, rowIndex: number): NatTableCellTemplateContext<Order> {
    const context = super.getCellTemplateContext(cell, rowIndex);

    return { ...context, rowIndex: context.rowIndex + 1 };
  }
}

export class ExtendedTable extends NatTable<Order> {
  protected override getCellTemplateContext(cell: Cell<Order>, rowIndex: number): NatTableCellTemplateContext<Order> {
    const context = super.getCellTemplateContext(cell, rowIndex);

    return { ...context, rowIndex: context.rowIndex + 1 };
  }

  protected read(row: Row<Order>): unknown[] {
    return [this.readValue(row, 'status', false), this.readCell(row, 'status', true, false)];
  }
}
