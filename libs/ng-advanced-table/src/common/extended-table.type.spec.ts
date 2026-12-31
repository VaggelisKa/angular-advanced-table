import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import type { NatTableCellTemplateContext } from './cell-template.type';
import type { Cell, Column, Row } from './table-features.type';

type Order = { readonly id: string; readonly status: string };

/** Apps that extend a renderer compile against its protected members, so a changed signature fails this file. */
class ExtendedGrid extends NatGrid<Order> {
  protected override getCellTemplateContext(cell: Cell<Order>, rowIndex: number): NatTableCellTemplateContext<Order> {
    const context = super.getCellTemplateContext(cell, rowIndex);

    return { ...context, rowIndex: context.rowIndex + 1 };
  }

  protected override onHeaderKeydown(event: KeyboardEvent, column: Column<Order, unknown>): void {
    super.onHeaderKeydown(event, column);
  }

  protected pinnedOffset(columnId: string): number | null {
    const { left, right } = this.columnRenderStates()[columnId];

    return left ?? right;
  }
}

class ExtendedTable extends NatTable<Order> {
  protected override getCellTemplateContext(cell: Cell<Order>, rowIndex: number): NatTableCellTemplateContext<Order> {
    const context = super.getCellTemplateContext(cell, rowIndex);

    return { ...context, rowIndex: context.rowIndex + 1 };
  }

  protected read(row: Row<Order>): unknown[] {
    return [this.readValue(row, 'status', false), this.readCell(row, 'status', true, false)];
  }
}

describe('FEATURE: protected members of the table renderers', () => {
  describe('GIVEN: an app that extends NatGrid and NatTable', () => {
    describe('WHEN: it overrides or calls their members', () => {
      it('THEN: it type-checks against their published signatures', () => {
        expect(ExtendedGrid.prototype).toBeInstanceOf(NatGrid);
        expect(ExtendedTable.prototype).toBeInstanceOf(NatTable);
      });
    });
  });
});
