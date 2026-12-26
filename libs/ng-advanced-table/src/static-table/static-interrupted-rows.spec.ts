import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { NatTable } from './static-table';

type Item = { id: string; group: string; amount: number; note: string };

const items: Item[] = ['a', 'b', 'c', 'd'].map((group, amount) => ({ id: `item-${group}`, group, amount, note: `note ${group}` }));

const columns: ColumnDef<Item>[] = [
  { accessorKey: 'id', header: 'Code', size: 100, meta: { rowHeader: true } },
  { accessorKey: 'group', header: 'Group', size: 100 },
  { accessorKey: 'amount', header: 'Amount', size: 100 },
  { accessorKey: 'note', header: 'Note', size: 100 }
];

@Component({
  selector: 'test-interrupted-rows',
  imports: [NatTable, NatTableSubHeaderTemplate, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()" columnSizingMode="fixed">
      <nat-table [columns]="columns" [data]="rows()" [immutableRows]="immutable()" accessibleName="Items" subHeaderColumn="group">
        <ng-template let-value="value" natTableSubHeader>{{ describe(value) }}</ng-template>
      </nat-table>
    </nat-table-surface>
  `
})
class InterruptedRowsHost {
  public readonly columns = columns;
  public readonly rows = signal(items);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly immutable = signal(false);
  public readonly failing = signal('');

  protected describe(group: unknown): string {
    if (group === this.failing()) throw new Error(`No name for ${group as string}`);

    return `Group ${group as string}`;
  }
}

describe('FEATURE: Text rows after an error in the middle of an update', () => {
  let fixture: ComponentFixture<InterruptedRowsHost>;
  let host: InterruptedRowsHost;

  /** The column and the pinned offset of each cell, row by row. */
  const cells = (): (string | undefined)[][][] =>
    queryAll(fixture, '[data-testid="nat-table-row"]').map((row) =>
      Array.from(row.querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]'), (cell) => [
        cell.dataset['columnId'],
        cell.style.insetInlineStart
      ])
    );
  const pinned = [
    ['note', '0px'],
    ['id', ''],
    ['group', ''],
    ['amount', '']
  ];
  const released = columns.map((column) => [(column as { accessorKey: string }).accessorKey, '']);

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(InterruptedRowsHost);
    host = fixture.componentInstance;
  });

  describe.each([false, true])(
    'GIVEN: grouped rows with immutableRows=%s and an app template that fails in the third group',
    (immutable) => {
      const interrupt = (): void => {
        host.immutable.set(immutable);
        fixture.detectChanges();
        host.failing.set('c');
        host.state.set({ columnPinning: { start: ['note'], end: [] } });

        expect(() => {
          fixture.detectChanges();
        }).toThrow('No name for c');
      };

      describe('WHEN: a column is pinned in the update that fails', () => {
        it('THEN: the rows above are complete, and the next update completes the others', () => {
          interrupt();
          expect(cells().slice(0, 2)).toStrictEqual([pinned, pinned]);

          host.failing.set('');
          fixture.detectChanges();
          expect(cells()).toStrictEqual([pinned, pinned, pinned, pinned]);
        });
      });

      describe('WHEN: the column is released again before an update succeeds', () => {
        it('THEN: no cell keeps the styles of the pinned column', () => {
          interrupt();
          host.failing.set('');
          host.state.set({ columnPinning: { start: [], end: [] } });
          fixture.detectChanges();
          expect(cells()).toStrictEqual([released, released, released, released]);
        });
      });

      describe.each([
        ['the table opens', false],
        ['an empty table gets its rows', true]
      ])('WHEN: the first update with rows fails, because %s', (_when, startsEmpty) => {
        it('THEN: the next updates show and style every row', () => {
          host.immutable.set(immutable);

          if (startsEmpty) {
            host.rows.set([]);
            fixture.detectChanges();
            host.rows.set(items);
          }

          host.failing.set('c');
          expect(() => {
            fixture.detectChanges();
          }).toThrow('No name for c');

          host.failing.set('b');
          host.state.set({ columnPinning: { start: ['note'], end: [] } });
          expect(() => {
            fixture.detectChanges();
          }).toThrow('No name for b');

          host.failing.set('');
          fixture.detectChanges();
          expect(cells()).toStrictEqual([pinned, pinned, pinned, pinned]);

          host.rows.update((rows) => rows.map((row) => ({ ...row })));
          fixture.detectChanges();
          expect(cells()).toStrictEqual([pinned, pinned, pinned, pinned]);

          host.state.set({ columnPinning: { start: [], end: [] } });
          fixture.detectChanges();
          expect(cells()).toStrictEqual([released, released, released, released]);
        });
      });
    }
  );
});
