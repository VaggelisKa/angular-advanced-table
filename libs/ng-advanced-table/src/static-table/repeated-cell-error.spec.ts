import { Component, ErrorHandler, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import { NatGrid } from '../table/table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

type Order = { readonly id: string };
type Column = Partial<ColumnDef<Order>>;

@Component({ selector: 'test-badge', template: 'badge' })
class Badge {}

@Component({ selector: 'test-broken', template: '' })
class Broken {
  public constructor() {
    throw new Error('broken record');
  }
}

@Component({
  selector: 'test-repeated-error-host',
  imports: [NatGrid, NatTable, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="sizing()" [state]="{ columnVisibility: { badge: showsBadge() } }">
      @if (grid()) {
        <nat-grid [columns]="columns()" [data]="rows" accessibleName="Orders" />
      } @else {
        <nat-table [columns]="columns()" [data]="rows" [immutableRows]="immutable()" accessibleName="Orders" />
      }
    </nat-table-surface>
  `
})
class RepeatedErrorHost {
  public readonly grid = signal(false);
  public readonly sizing = signal<'fill' | 'fixed'>('fill');
  public readonly immutable = signal(false);
  public readonly showsBadge = signal(false);
  public readonly columns = signal<ColumnDef<Order>[]>([]);

  protected readonly rows: Order[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
}

const componentOrBroken = (read: () => string): unknown => {
  try {
    return read() && Badge;
  } catch {
    return Broken;
  }
};

const failures: { kind: string; column: (read: (id: string) => string) => Column; working: string }[] = [
  { kind: 'a callback that returns text', column: (read) => ({ cell: ({ row }) => read(row.id) }), working: 'ok' },
  {
    kind: 'a callback that returns a component',
    column: (read) => ({ cell: ({ row }): unknown => read(row.id) && Badge }),
    working: 'badge'
  },
  {
    kind: 'a callback that returns nothing',
    column: (read) => ({ cell: ({ row }): unknown => read(row.id) && null }),
    working: ''
  },
  {
    kind: 'the constructor of a component',
    column: (read) => ({ cell: ({ row }) => componentOrBroken(() => read(row.id)) }),
    working: 'badge'
  },
  {
    kind: 'a callback next to a working tone',
    column: (read) => ({ cell: ({ row }) => read(row.id), meta: { cellTone: () => 'positive' } }),
    working: 'ok'
  },
  {
    kind: 'a tone next to a working callback',
    column: (read) => ({ cell: () => 'text', meta: { cellTone: ({ row }) => (read(row.id) ? 'positive' : null) } }),
    working: 'text'
  }
];

describe('FEATURE: a cell that fails more than once', () => {
  describe.each([
    { renderer: 'NatGrid', grid: true, sizing: 'fill', immutable: false },
    { renderer: 'NatTable', grid: false, sizing: 'fill', immutable: false },
    { renderer: 'NatTable with fixed widths', grid: false, sizing: 'fixed', immutable: false },
    { renderer: 'NatTable with immutable rows', grid: false, sizing: 'fixed', immutable: true }
  ] as const)('GIVEN: a $renderer', ({ grid, sizing, immutable }) => {
    describe.each(failures)('WHEN: $kind keeps failing, works again and fails with the same message', ({ column, working }) => {
      it('THEN: each of the two failures is reported once', async () => {
        const fails = signal(false);
        const pass = signal(0);
        const handleError = vi.fn<(error: unknown) => void>();

        const status = column((id) => {
          pass();

          if (id === 'b' && fails()) throw new Error('broken record');

          return 'ok';
        });
        const columns = [
          { id: 'status', header: 'Status', ...status },
          { id: 'note', header: 'Note', cell: (): string => 'note' },
          { id: 'badge', header: 'Badge', cell: (): unknown => Badge }
        ] as ColumnDef<Order>[];

        TestBed.configureTestingModule({
          providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }]
        });

        const fixture = TestBed.createComponent(RepeatedErrorHost);
        const host = fixture.componentInstance;

        host.grid.set(grid);
        host.sizing.set(sizing);
        host.immutable.set(immutable);
        host.columns.set(columns);

        for (const reports of [1, 2]) {
          fails.set(true);
          await expect(fixture.whenStable()).rejects.toThrow('broken record');

          const changes = [
            // The component makes rows of text draw their general cells.
            (): void => host.showsBadge.set(true),
            (): void => host.showsBadge.set(false),
            (): void => host.columns.update((shown) => shown.toReversed())
          ];

          for (const change of changes) {
            change();
            await fixture.whenStable();
            pass.update((count) => count + 1);
            await fixture.whenStable();
          }

          expect(handleError).toHaveBeenCalledTimes(reports);

          fails.set(false);
          await fixture.whenStable();
          expect(queryAll(fixture, '[data-testid="nat-table-cell-status"]').map((cell) => cell.textContent.trim())).toStrictEqual([
            working,
            working,
            working
          ]);
        }
      });
    });
  });
});
