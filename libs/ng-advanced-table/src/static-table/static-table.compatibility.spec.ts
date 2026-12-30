import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Cell, CellContext, Column, Row } from '../common/table-features.type';
import type { Product } from '../test-helpers/static-row-host.helper';
import { StaticRowHost, columns, products } from '../test-helpers/static-row-host.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';

/** Protected members in the published types that `NatTable` itself no longer uses. */
type InheritedMembers = {
  rowPlan(): { readonly fixed: { readonly fields: ReadonlyMap<string, unknown>; readonly styled: boolean } | null } | null;
  readValue(row: Row<Product>, id: string, immutable: boolean): unknown;
  readCell(row: Row<Product>, id: string, plain: boolean, immutable: boolean): unknown;
  getCellTone(column: Column<Product>, context: CellContext<Product>): unknown;
  getCellTemplateContext(cell: Cell<Product>, rowIndex: number): object;
};

describe('FEATURE: Compatibility of NatTable for apps that extend or style it', () => {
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

  describe('GIVEN: columns of text', () => {
    describe('WHEN: the plan of a row is read', () => {
      it('THEN: it has the fields of the fixed text', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);
        const host = fixture.componentInstance;

        host.columns.set(columns.slice(0, 2));
        host.rows.set(products(2));
        await fixture.whenStable();

        const members = host.renderer() as unknown as InheritedMembers;

        const fixed = members.rowPlan()?.fixed;

        expect([...(fixed?.fields.keys() ?? [])]).toStrictEqual(['id', 'price']);
        expect(fixed?.styled).toBe(false);
      });
    });
  });

  describe('GIVEN: fixed widths, a cell callback and a cell template', () => {
    describe('WHEN: the cells render', () => {
      it('THEN: the cells that only their column sizes keep their class', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);

        fixture.componentInstance.columns.set([columns[1], { ...columns[2], cell: ({ row }): number => row.index }]);
        fixture.componentInstance.editor.set(true);
        await fixture.whenStable();

        const sized = ['price', 'field0'].map((id) =>
          queryRequired(fixture, `td[data-testid="nat-table-cell-${id}"]`).classList.contains('is-column-sized')
        );

        expect(sized).toStrictEqual([false, true]);
      });
    });
  });
});
