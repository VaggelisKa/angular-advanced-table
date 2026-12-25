import { Component, provideZonelessChangeDetection, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatGrid } from './table';

type Reading = { readonly id: string; readonly amount: number; readonly takenAt: Date };

const day = (date: number): Date => new Date(2026, 0, date);

@Component({
  selector: 'nat-sort-order-host',
  imports: [NatGrid, NatList, NatTable],
  providers: [NatTableService],
  template: `
    <nat-table [columns]="columns" [data]="rows" accessibleName="Table" data-testid="table" />
    <nat-grid [columns]="columns" [data]="rows" accessibleName="Grid" data-testid="grid" />
    <nat-list [columns]="columns" [data]="rows" accessibleName="List" data-testid="list" />
  `
})
class SortOrderHost {
  protected readonly columns: ColumnDef<Reading, unknown>[] = [
    { accessorKey: 'id', header: 'Id', meta: { rowHeader: true } },
    { accessorKey: 'amount', header: 'Amount' },
    { accessorKey: 'takenAt', header: 'Taken at' }
  ];

  protected readonly rows: Reading[] = [
    { id: 'high', amount: 30, takenAt: day(3) },
    { id: 'bad-1', amount: Number.NaN, takenAt: new Date(Number.NaN) },
    { id: 'low', amount: -10, takenAt: day(1) },
    { id: 'bad-2', amount: Number.NaN, takenAt: new Date(Number.NaN) },
    { id: 'middle', amount: 20, takenAt: day(2) }
  ];

  public readonly grid = viewChild.required<NatGrid<Reading>>(NatGrid);
}

const ASCENDING = ['low', 'middle', 'high', 'bad-1', 'bad-2'];
const DESCENDING = ['bad-1', 'bad-2', 'high', 'middle', 'low'];

describe('FEATURE: sort order of values that cannot be compared', () => {
  describe.each(['amount', 'takenAt'])('GIVEN: NaN numbers and invalid dates, sorted by %s', (id) => {
    describe.each([
      ['ascending', false, ASCENDING],
      ['descending', true, DESCENDING]
    ] as const)('WHEN: the direction is %s', (_, desc, expected) => {
      it('THEN: every renderer keeps them together at the end of the ascending order', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

        const fixture = TestBed.createComponent(SortOrderHost);

        await fixture.whenStable();
        fixture.componentInstance.grid().patchState({ sorting: [{ id, desc }] });
        await fixture.whenStable();

        const idsIn = (rows: string): (string | undefined)[] =>
          queryAll(fixture, rows).map((row) => expected.find((rowId) => row.textContent.includes(rowId)));

        expect(idsIn('[data-testid="table"] [data-testid="nat-table-row"]')).toStrictEqual(expected);
        expect(idsIn('[data-testid="grid"] [data-testid="nat-table-row"]')).toStrictEqual(expected);
        expect(idsIn('[data-testid="list"] [data-testid="nat-list-item"]')).toStrictEqual(expected);
      });
    });
  });
});
