import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { Row } from '../test-helpers/table-data.helper';
import { buildRows, getRowIdValue } from '../test-helpers/table-data.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import type { TableHost } from '../test-helpers/table-hosts.helper';
import { createTableHostFixture, getInternalStore } from '../test-helpers/table-hosts.helper';

/** Name and throughput of every rendered row, in order. */
const renderedRows = (fixture: ComponentFixture<TableHost>): string[] =>
  [...queryRequired<HTMLTableSectionElement>(fixture, '[data-testid="nat-table-body"]').rows].map((row) =>
    ['name', 'throughput'].map((id) => row.querySelector(`[data-testid="nat-table-cell-${id}"]`)?.textContent.trim()).join(' ')
  );

const setRows = async (fixture: ComponentFixture<TableHost>, rows: Row[]): Promise<void> => {
  fixture.componentInstance.rows.set(rows);
  await fixture.whenStable();
};

describe('FEATURE: NatGrid data changes', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }).compileComponents();
  });

  describe('GIVEN: a grid whose rows have rendered once', () => {
    describe('WHEN: records are edited, added, removed, and reordered', () => {
      it('THEN: it renders the current records in the current order', async () => {
        const { fixture, host } = await createTableHostFixture({ initialState: {} });
        const [alpha, beta, gamma] = host.rows();

        await setRows(fixture, [alpha, { ...beta, throughput: 5 }, gamma]);
        expect(renderedRows(fixture)).toStrictEqual(['Alpha 1000', 'Beta 5', 'Gamma 3000']);

        await setRows(fixture, [gamma, alpha]);
        expect(renderedRows(fixture)).toStrictEqual(['Gamma 3000', 'Alpha 1000']);

        await setRows(fixture, [gamma, beta, alpha]);
        expect(renderedRows(fixture)).toStrictEqual(['Gamma 3000', 'Beta 2000', 'Alpha 1000']);
      });
    });

    describe('WHEN: a record is changed in place and the data arrives in a new array', () => {
      it('THEN: it renders, sorts, and filters by the new value', async () => {
        const { fixture, host } = await createTableHostFixture({
          initialState: { sorting: [{ id: 'throughput', desc: true }] },
          getRowId: getRowIdValue
        });
        const [alpha, beta, gamma] = host.rows();

        await setRows(fixture, [alpha, beta, gamma]);
        expect(renderedRows(fixture)).toStrictEqual(['Gamma 3000', 'Beta 2000', 'Alpha 1000']);

        Object.assign(alpha, { name: 'Omega', throughput: 9000 });
        await setRows(fixture, [alpha, beta, gamma]);
        expect(renderedRows(fixture)).toStrictEqual(['Omega 9000', 'Gamma 3000', 'Beta 2000']);

        getInternalStore(fixture).table.setGlobalFilter('omega');
        await fixture.whenStable();
        expect(renderedRows(fixture)).toStrictEqual(['Omega 9000']);

        Object.assign(alpha, { name: 'Alpha' });
        Object.assign(beta, { name: 'Omega 2' });
        await setRows(fixture, [alpha, beta, gamma]);
        expect(renderedRows(fixture)).toStrictEqual(['Omega 2 2000']);
      });
    });

    describe('WHEN: the selected record moves, is replaced, and is removed', () => {
      it('THEN: the selection follows its row id', async () => {
        const { fixture, host } = await createTableHostFixture({ initialState: {}, enableRowSelection: true });
        const { table } = getInternalStore(fixture);
        const [alpha, beta, gamma] = host.rows();
        const selectedNames = (): string[] => table.getSelectedRowModel().rows.map((row) => row.original.name);

        table.setRowSelection({ [beta.id]: true });
        await fixture.whenStable();

        await setRows(fixture, [gamma, { ...beta, name: 'Beta 2' }, alpha]);
        expect(selectedNames()).toStrictEqual(['Beta 2']);
        expect(table.getRow(beta.id).getIsSelected()).toBe(true);

        await setRows(fixture, [gamma, alpha]);
        expect(selectedNames()).toStrictEqual([]);

        await setRows(fixture, buildRows(3));
        expect(selectedNames()).toStrictEqual(['Beta']);
      });
    });

    describe('WHEN: a client-paginated grid gets new records while the second page is open', () => {
      it('THEN: it stays on that page and renders the current records of it', async () => {
        const { fixture } = await createTableHostFixture({
          enablePagination: true,
          initialState: { pagination: { pageIndex: 1, pageSize: 2 } }
        });

        expect(renderedRows(fixture)).toStrictEqual(['Gamma 3000', 'Delta 4000']);

        await setRows(
          fixture,
          buildRows(6).map((row) => ({ ...row, throughput: row.throughput + 1 }))
        );

        expect(renderedRows(fixture)).toStrictEqual(['Gamma 3001', 'Delta 4001']);
      });
    });

    describe('WHEN: a row is activated after its record was replaced', () => {
      it('THEN: the event carries the current record and row', async () => {
        const { fixture, host } = await createTableHostFixture({ initialState: {} });
        const [alpha, ...others] = host.rows();
        const edited = { ...alpha, name: 'Alpha 2' };

        await setRows(fixture, [edited, ...others]);
        queryRequired(fixture, '[data-testid="nat-table-row"]').click();

        expect(host.rowActivateEvents).toHaveLength(1);

        const [{ row, rowData }] = host.rowActivateEvents;

        expect(rowData).toBe(edited);
        expect([row.id, row.index, row.getValue('name')]).toStrictEqual([alpha.id, 0, 'Alpha 2']);
      });
    });
  });
});
