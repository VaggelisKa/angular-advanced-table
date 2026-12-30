import { Component, ErrorHandler, input, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import { NatGrid } from '../table/table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTable } from './static-table';

type Order = { readonly id: string; readonly status: string };
type Column = Partial<ColumnDef<Order>>;

/** The table looks at the first five to decide how to draw a column, so the last one fails. */
const rows: Order[] = ['a', 'b', 'c', 'd', 'e', 'failing'].map((id) => ({ id, status: id }));

@Component({ selector: 'test-badge', template: 'badge' })
class Badge {}

@Component({ selector: 'test-value', template: '{{ value() }}' })
class Value {
  public readonly value = input.required<string>();
}

@Component({ selector: 'test-broken', template: '' })
class Broken {
  public constructor() {
    throw new Error('broken record');
  }
}

@Component({
  selector: 'test-repeated-error-host',
  imports: [NatGrid, NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="sizing()" [state]="{ columnVisibility: { badge: showsBadge() } }">
      @if (grid()) {
        <nat-grid [columns]="columns()" [data]="rows" [dataStatus]="status()" accessibleName="Orders">
          @if (projected()) {
            <ng-template let-value natTableCell="status">{{ value }}</ng-template>
          }
        </nat-grid>
      } @else {
        <nat-table [columns]="columns()" [data]="rows" [dataStatus]="status()" [immutableRows]="immutable()" accessibleName="Orders">
          @if (projected()) {
            <ng-template let-value natTableCell="status">{{ value }}</ng-template>
          }
        </nat-table>
      }
    </nat-table-surface>
  `
})
class RepeatedErrorHost {
  public readonly grid = signal(false);
  public readonly sizing = signal<'fill' | 'fixed'>('fill');
  public readonly immutable = signal(false);
  public readonly projected = signal(false);
  public readonly showsBadge = signal(false);
  public readonly status = signal<'error' | 'success'>('success');
  public readonly columns = signal<ColumnDef<Order>[]>([]);

  protected readonly rows = rows;
}

const orBroken = (read: () => unknown): unknown => {
  try {
    return read();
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
    column: (read) => ({ cell: ({ row }) => orBroken(() => read(row.id) && Badge) }),
    working: 'badge'
  },
  {
    kind: 'the constructor of a component instead of text',
    column: (read) => ({ cell: ({ row }) => orBroken(() => read(row.id)) }),
    working: 'ok'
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

const failLast = (id: string): string => {
  if (id === 'failing') throw new Error('broken record');

  return 'ok';
};

const note: ColumnDef<Order> = { id: 'note', header: 'Note', cell: (): string => 'note' };

describe('FEATURE: a cell that fails more than once', () => {
  describe.each([
    { renderer: 'NatGrid', grid: true, sizing: 'fill', immutable: false },
    { renderer: 'NatTable', grid: false, sizing: 'fill', immutable: false },
    { renderer: 'NatTable with fixed widths', grid: false, sizing: 'fixed', immutable: false },
    { renderer: 'NatTable with immutable rows', grid: false, sizing: 'fixed', immutable: true }
  ] as const)('GIVEN: a $renderer', ({ grid, sizing, immutable }) => {
    let fixture: ComponentFixture<RepeatedErrorHost>;
    let host: RepeatedErrorHost;
    let handleError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

    const texts = (): string[] => queryAll(fixture, '[data-testid="nat-table-cell-status"]').map((cell) => cell.textContent.trim());

    beforeEach(() => {
      handleError = vi.fn<(error: unknown) => void>();
      TestBed.configureTestingModule({
        providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }]
      });
      fixture = TestBed.createComponent(RepeatedErrorHost);
      host = fixture.componentInstance;
      host.grid.set(grid);
      host.sizing.set(sizing);
      host.immutable.set(immutable);
    });

    describe.each(failures)('WHEN: $kind keeps failing, works again and fails with the same message', ({ column, working }) => {
      it('THEN: each of the two failures is reported once', async () => {
        const fails = signal(false);
        const pass = signal(0);

        const status = column((id) => {
          pass();

          return fails() ? failLast(id) : 'ok';
        });
        const columns = [
          { id: 'status', header: 'Status', ...status },
          note,
          { id: 'badge', header: 'Badge', cell: (): unknown => Badge }
        ] as ColumnDef<Order>[];

        host.columns.set(columns);

        for (const reports of [1, 2]) {
          fails.set(true);
          await expect(fixture.whenStable()).rejects.toThrow('broken record');

          const changes = [
            // The component makes rows of text draw their general cells.
            (): void => host.showsBadge.set(true),
            (): void => host.showsBadge.set(false),
            // The rows leave the page and come back, as in a virtual scroll.
            (): void => host.status.set('error'),
            (): void => host.status.set('success'),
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
          expect(texts()).toStrictEqual(rows.map(() => working));
        }
      });
    });

    describe.each<{ kind: string; between: Column; projected?: boolean }>([
      { kind: 'a projected template', between: { accessorKey: 'id' }, projected: true },
      { kind: 'a value component', between: { accessorKey: 'id', meta: { staticValueComponent: Value } } },
      { kind: 'the plain value', between: { id: 'status', accessorKey: 'status' } },
      { kind: 'another callback', between: { cell: ({ row }): string => row.id } }
    ])('WHEN: $kind fills the cell in between', ({ between, projected = false }) => {
      it('THEN: the callback reports its error again when it comes back', async () => {
        const failing: ColumnDef<Order> = { id: 'status', header: 'Status', cell: ({ row }): string => failLast(row.id) };

        for (const reports of [1, 2]) {
          host.projected.set(false);
          host.columns.set([failing, note]);
          await expect(fixture.whenStable()).rejects.toThrow('broken record');
          expect(handleError).toHaveBeenCalledTimes(reports);

          host.projected.set(projected);
          host.columns.set([{ id: 'status', header: 'Status', ...between } as ColumnDef<Order>, note]);
          await fixture.whenStable();
          expect(texts()).toStrictEqual(rows.map(({ id }) => id));
        }
      });
    });
  });
});
