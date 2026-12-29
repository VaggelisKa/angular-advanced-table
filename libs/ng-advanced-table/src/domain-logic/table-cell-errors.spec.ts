import { Component, ErrorHandler, Injector, afterNextRender, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import { NatTable } from '../static-table/static-table';
import { NatGrid } from '../table/table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';

type Order = { readonly id: string; readonly fails: boolean };

const label = signal('');

@Component({
  selector: 'test-cell-errors-host',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      @if (grid()) {
        <nat-grid [columns]="columns" [data]="rows()" accessibleName="Orders" />
      } @else {
        <nat-table [columns]="columns" [data]="rows()" accessibleName="Orders" />
      }
    </nat-table-surface>
  `
})
class CellErrorsHost {
  public readonly grid = signal(false);
  public readonly rows = signal<readonly Order[]>([{ id: 'a', fails: false }]);

  protected readonly columns: ColumnDef<Order>[] = [
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }): string => {
        if (row.original.fails) throw new Error('broken record');

        return 'ok';
      }
    },
    { id: 'label', header: 'Label', cell: (): string => label() }
  ];
}

describe('FEATURE: Updates around the error of a cell', () => {
  describe.each([
    { renderer: 'NatGrid', grid: true },
    { renderer: 'NatTable', grid: false }
  ])('GIVEN: a $renderer', ({ grid }) => {
    describe('WHEN: a signal behind another cell changes just before the error is thrown', () => {
      it('THEN: the cell shows that change and the next one', async () => {
        const handleError = vi.fn<(error: unknown) => void>();

        TestBed.configureTestingModule({
          providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }]
        });
        label.set('first');

        const fixture = TestBed.createComponent(CellErrorsHost);
        const shown = (): string[] => queryAll(fixture, '[data-testid="nat-table-cell-label"]').map((cell) => cell.textContent.trim());

        fixture.componentInstance.grid.set(grid);
        await fixture.whenStable();
        expect(shown()).toStrictEqual(['first']);

        fixture.componentInstance.rows.set([{ id: 'a', fails: true }]);
        afterNextRender({ read: () => label.set('second') }, { injector: TestBed.inject(Injector) });
        await expect(fixture.whenStable()).rejects.toThrow('broken record');
        await fixture.whenStable();
        expect(shown()).toStrictEqual(['second']);

        label.set('third');
        await fixture.whenStable();
        expect(shown()).toStrictEqual(['third']);
        expect(handleError).toHaveBeenCalledOnce();
      });
    });
  });
});
