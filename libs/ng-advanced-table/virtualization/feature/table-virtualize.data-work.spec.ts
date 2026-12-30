import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatGrid, NatTableService } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';

import { buildRows } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatTableVirtualize } from './table-virtualize.directive';

const ROW_COUNT = 1000;

const readIds = new Set<string>();

const stableRowId = (row: Row): string => row.id;

const readName = (row: Row): string => {
  readIds.add(row.id);

  return row.name;
};

@Component({
  selector: 'test-virtual-data-work-host',
  imports: [NatGrid, NatTableVirtualize],
  providers: [NatTableService],
  styles: `
    nat-grid {
      --nat-table-height: 200px;
    }
  `,
  template: `
    <nat-grid
      [columns]="columns"
      [data]="rows()"
      [getRowId]="getRowId"
      [natTableVirtualize]="{ rowHeight: 40 }"
      accessibleName="Virtual operations" />
  `
})
class DataWorkHost {
  public readonly rows = signal<Row[]>(buildRows(ROW_COUNT));
  public readonly grid = viewChild.required<NatGrid<Row>>(NatGrid);
  public readonly getRowId = stableRowId;
  protected readonly columns: ColumnDef<Row, unknown>[] = [{ id: 'name', header: 'Service', accessorFn: readName }];
}

const mountedIds = (fixture: ComponentFixture<DataWorkHost>): string[] =>
  queryAll(fixture, '[data-testid="nat-table-row"]').map((row) => row.dataset['rowId'] ?? '');

/** Rows that hold an object besides their record and sub-rows, such as a value or filter cache. */
const idsOfRowsWithCaches = (fixture: ComponentFixture<DataWorkHost>): string[] => {
  const { rows } = fixture.componentInstance.grid().table.getCoreRowModel();

  return rows
    .filter((row) => {
      const known = new Set<unknown>([row.original, row.subRows]);

      return Object.values(row).some((value) => Object(value) === value && !known.has(value));
    })
    .map((row) => row.id);
};

/**
 * Counts work instead of timing it. When one of these fails, a data change does work for every
 * record again: either the library reads all rows somewhere, or a TanStack release changed its rows
 * and `core-row-model.util.ts` fell back to TanStack's slower ones.
 */
describe('FEATURE: work per data change in a virtualized grid', () => {
  let fixture: ComponentFixture<DataWorkHost>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DataWorkHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(DataWorkHost);
    await fixture.whenStable();
  });

  describe('GIVEN: one thousand records of which a few are mounted', () => {
    describe.each<readonly [string, (rows: Row[]) => Row[]]>([
      ['one record is replaced', (rows): Row[] => rows.map((row, index) => (index === 1 ? { ...row, name: 'Edited' } : row))],
      ['every record is replaced', (rows): Row[] => rows.map((row) => ({ ...row, name: `${row.name} 2` }))],
      ['the same records arrive in a new array', (rows): Row[] => [...rows]],
      ['records are appended', (): Row[] => buildRows(ROW_COUNT + 10)]
    ])('WHEN: %s', (_, change) => {
      it('THEN: it reads values and creates row caches only for mounted rows', async () => {
        readIds.clear();
        fixture.componentInstance.rows.update(change);
        await fixture.whenStable();

        const mounted = mountedIds(fixture);

        expect(mounted.length).toBeGreaterThan(0);
        expect(mounted.length).toBeLessThan(ROW_COUNT / 10);
        expect(mounted).toStrictEqual(expect.arrayContaining([...readIds]));
        expect(mounted).toStrictEqual(expect.arrayContaining(idsOfRowsWithCaches(fixture)));
      });

      it('THEN: it does not build the lookup of rows by id', async () => {
        fixture.componentInstance.rows.update(change);
        await fixture.whenStable();

        const model = fixture.componentInstance.grid().table.getCoreRowModel();

        // The lookup only has an id given to a row now if nothing built it before.
        Object.assign(model.rows[ROW_COUNT - 1], { id: 'set-after-render' });

        expect(Object.keys(model.rowsById)).toContain('set-after-render');
      });
    });

    describe('WHEN: the sorting changes', () => {
      it('THEN: it does not read the id of every row', async () => {
        const { table } = fixture.componentInstance.grid();
        let idReads = 0;

        for (const row of table.getCoreRowModel().rows) {
          const { id } = row;

          Object.defineProperty(row, 'id', {
            get: () => {
              idReads += 1;

              return id;
            }
          });
        }

        table.setSorting([{ id: 'name', desc: true }]);
        await fixture.whenStable();

        expect(mountedIds(fixture)[0]).not.toBe(buildRows(1)[0].id);
        expect(idReads).toBeLessThan(ROW_COUNT);
      });
    });
  });
});
