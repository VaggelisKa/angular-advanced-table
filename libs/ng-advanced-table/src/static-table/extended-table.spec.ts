import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Cell, CellContext, Column, Row } from '../common/table-features.type';
import type { Product } from '../test-helpers/static-row-host.helper';
import { StaticRowHost, columns, products } from '../test-helpers/static-row-host.helper';

/** Protected members in the published types that `NatTable` itself no longer uses. */
type InheritedMembers = {
  readValue(row: Row<Product>, id: string, immutable: boolean): unknown;
  readCell(row: Row<Product>, id: string, plain: boolean, immutable: boolean): unknown;
  getCellTone(column: Column<Product>, context: CellContext<Product>): unknown;
  getCellTemplateContext(cell: Cell<Product>, rowIndex: number): object;
};

describe('FEATURE: Members of NatTable for apps that extend it', () => {
  describe('GIVEN: a table with a tone on one column', () => {
    describe('WHEN: a cell is read through the protected members', () => {
      it('THEN: they return its value, tone and contexts', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);
        const host = fixture.componentInstance;

        host.columns.set([columns[0], { ...columns[1], meta: { cellTone: (): 'positive' => 'positive' } }]);
        host.rows.set(products(2));
        await fixture.whenStable();

        const table = host.renderer();
        const members = table as unknown as InheritedMembers;
        const row = table.table.getRowModel().rows[1];
        const cell = row.getAllCellsByColumnId()['price'];
        const { column } = cell;

        expect(members.readValue(row, 'price', false)).toBe(1);
        expect(members.readCell(row, 'price', true, false)).toBe(1);
        expect(members.readCell(row, 'price', false, false)).toBe(cell.getContext());
        expect(members.getCellTone(column, cell.getContext())).toBe('positive');
        expect(members.getCellTemplateContext(cell, 1)).toStrictEqual({
          $implicit: 1,
          value: 1,
          row,
          column,
          cell,
          rowIndex: 1,
          renderer: 'table',
          table: column.table
        });
      });
    });
  });
});
