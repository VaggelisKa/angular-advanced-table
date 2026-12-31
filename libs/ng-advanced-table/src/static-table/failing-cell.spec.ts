import { Component, ErrorHandler, PLATFORM_ID, inject, input, provideZonelessChangeDetection, signal } from '@angular/core';
import type { Provider } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatGrid } from '../table/table';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTable } from './static-table';

type Order = { id: string; note: string; status: string };

@Component({ selector: 'test-status', template: '{{ value() }}' })
class Status {
  public readonly value = input.required<string>();
}

/** Comes before the table and shows what is in it, like a pager or a result count. */
@Component({ selector: 'test-notes', template: '<span data-testid="notes">{{ notes() }}</span>' })
class Notes {
  private readonly service = inject<NatTableService<Order>>(NatTableService);

  protected notes(): string {
    const rows = this.service.controller()?.table.getRowModel().rows ?? [];

    return rows.map((row) => row.original.note).join();
  }
}

/** Fails without a value, as consumer templates can. */
const trim = (value: unknown): string => (value as string).trim();

@Component({
  selector: 'test-failing-cell-host',
  imports: [NatGrid, NatTable, NatTableCellTemplate, Notes, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="sizing()">
      <test-notes />
      @if (grid()) {
        <nat-grid [columns]="columns()" [data]="rows()" accessibleName="Orders" enableRowSelection>
          @if (projected()) {
            <ng-template let-value natTableCell="status">{{ text(value) }}</ng-template>
          }
        </nat-grid>
      } @else {
        <nat-table [columns]="columns()" [data]="rows()" [immutableRows]="immutable()" accessibleName="Orders" enableRowSelection>
          @if (projected()) {
            <ng-template let-value natTableCell="status">{{ text(value) }}</ng-template>
          }
        </nat-table>
      }
    </nat-table-surface>
    <span data-testid="after">{{ rows()[0].note }}</span>
  `
})
class FailingCellHost {
  public readonly grid = signal(false);
  public readonly sizing = signal<'fill' | 'fixed'>('fill');
  public readonly immutable = signal(false);
  public readonly projected = signal(false);
  public readonly rows = signal<Order[]>([]);
  public readonly columns = signal<ColumnDef<Order>[]>([]);

  protected readonly text = trim;
}

const ids = ['a', 'b', 'c'];
const publish = (value: string): Order[] => ids.map((id) => ({ id, note: value, status: value }));

const unreadable = (record: Order): Order =>
  Object.defineProperty({ ...record }, 'status', {
    enumerable: true,
    get: () => {
      throw new Error('broken record');
    }
  });

const readStatus = ({ id, status }: Order): string => {
  if (id === 'b' && status === 'new') throw new Error('broken record');

  return status;
};

type Failure = {
  kind: string;
  column: ColumnDef<Order>;
  projected?: boolean;
  getter?: boolean;
  expected?: string[];
  tones?: string[];
};

const failures: Failure[] = [
  { kind: 'a cell callback', column: { accessorKey: 'status', header: 'Status', cell: ({ row }) => readStatus(row.original) } },
  { kind: 'the getter behind a text column', column: { accessorKey: 'status', header: 'Status' }, getter: true },
  { kind: 'an accessor function', column: { id: 'status', header: 'Status', accessorFn: readStatus } },
  {
    kind: 'the accessor of a projected template',
    column: { id: 'status', header: 'Status', accessorFn: readStatus },
    projected: true
  },
  {
    kind: 'the getter behind a value component',
    column: { accessorKey: 'status', header: 'Status', meta: { staticValueComponent: Status } },
    getter: true
  },
  {
    kind: 'a cellTone callback',
    column: {
      accessorKey: 'status',
      header: 'Status',
      meta: { cellTone: ({ row }) => (readStatus(row.original) ? 'positive' : null) }
    },
    expected: ['new', 'new', 'new'],
    tones: ['positive', '', 'positive']
  },
  {
    kind: 'the accessor of a projected template with a tone',
    column: {
      id: 'status',
      header: 'Status',
      accessorFn: readStatus,
      meta: { cellTone: ({ row }) => (row.id === 'b' ? null : 'positive') }
    },
    projected: true,
    tones: ['positive', '', 'positive']
  }
];

/** Fails after the status column of the same row. */
const secondColumn: ColumnDef<Order> = {
  id: 'second',
  header: 'Second',
  cell: ({ row }): string => {
    if (row.original.status === 'new' && row.id !== 'a') throw new Error('second');

    return '';
  }
};

describe('FEATURE: a body cell that throws', () => {
  let fixture: ComponentFixture<FailingCellHost>;
  let host: FailingCellHost;
  let handleError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

  const texts = (testId: string): string[] =>
    queryAll(fixture, `[data-testid="${testId}"]`).map((element) => element.textContent.trim());

  const setup = (...providers: Provider[]): void => {
    handleError = vi.fn<(error: unknown) => void>();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }, ...providers]
    });
    fixture = TestBed.createComponent(FailingCellHost);
    host = fixture.componentInstance;
  };

  const renderers = [
    { renderer: 'NatGrid', grid: true, sizing: 'fill', immutable: false },
    { renderer: 'NatTable', grid: false, sizing: 'fill', immutable: false },
    { renderer: 'NatTable with fixed widths', grid: false, sizing: 'fixed', immutable: false },
    { renderer: 'NatTable with immutable rows', grid: false, sizing: 'fixed', immutable: true }
  ] as const;

  describe.each(renderers)('GIVEN: a $renderer', ({ grid, sizing, immutable }) => {
    const show = (columns: ColumnDef<Order>[], projected = false): void => {
      host.grid.set(grid);
      host.sizing.set(sizing);
      host.immutable.set(immutable);
      host.projected.set(projected);
      host.columns.set(columns);
      host.rows.set(publish('old'));
    };

    describe.each(failures)(
      'WHEN: $kind throws for one of the new records',
      ({ column, projected, getter, expected = ['new', '', 'new'], tones = ['', '', ''] }) => {
        it('THEN: everything else shows the new records, the error is reported once and the cell recovers', async () => {
          const next = publish('new');

          setup();
          show([column, { accessorKey: 'note', header: 'Note' }], projected);
          await fixture.whenStable();
          expect(texts('nat-table-cell-status')).toStrictEqual(['old', 'old', 'old']);

          host.rows.set(getter ? next.with(1, unreadable(next[1])) : next);
          await expect(fixture.whenStable()).rejects.toThrow('broken record');

          expect(texts('nat-table-cell-status')).toStrictEqual(expected);
          expect(texts('nat-table-cell-note')).toStrictEqual(['new', 'new', 'new']);
          expect(texts('notes')).toStrictEqual(['new,new,new']);
          expect(texts('after')).toStrictEqual(['new']);

          expect(queryAll(fixture, '[data-testid="nat-table-cell-status"]').map((cell) => cell.dataset['tone'] ?? '')).toStrictEqual(
            tones
          );

          // Draws the rows again with the record that fails.
          host.columns.update((columns) => columns.toReversed());
          await fixture.whenStable();
          expect(texts('nat-table-cell-status')).toStrictEqual(expected);
          expect(handleError).toHaveBeenCalledOnce();

          host.rows.set(publish('newer'));
          await fixture.whenStable();
          expect(texts('nat-table-cell-status')).toStrictEqual(['newer', 'newer', 'newer']);
        });
      }
    );

    describe('WHEN: cells already fail in the first render', () => {
      it('THEN: the other cells render, the first error is thrown and the second one is handled', async () => {
        setup();
        show([failures[0].column, secondColumn, { accessorKey: 'note', header: 'Note' }]);
        host.rows.set(
          publish('new').with(0, { id: 'b', note: 'new', status: 'new' }).with(1, { id: 'a', note: 'new', status: 'new' })
        );
        await expect(fixture.whenStable()).rejects.toThrow('broken record');

        expect(texts('nat-table-cell-status')).toStrictEqual(['', 'new', 'new']);
        expect(texts('nat-table-cell-note')).toStrictEqual(['new', 'new', 'new']);
        expect(handleError.mock.calls.map(String)).toStrictEqual(['Error: broken record', 'Error: second']);
      });
    });

    describe('WHEN: a signal makes a callback fail, fail in another way and recover', () => {
      it('THEN: the other rows follow the signal and each failure is reported', async () => {
        const label = signal('x');

        setup();
        show([
          {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }): string => {
              const text = label();

              if (row.id === 'a' && text.startsWith('!')) throw new Error(text);

              return text;
            }
          }
        ]);
        await fixture.whenStable();

        for (const text of ['!1', '!2']) {
          label.set(text);
          await expect(fixture.whenStable()).rejects.toThrow(text);
          expect(texts('nat-table-cell-status')).toStrictEqual(['', text, text]);
        }

        label.set('y');
        await fixture.whenStable();
        expect(texts('nat-table-cell-status')).toStrictEqual(['y', 'y', 'y']);
      });
    });

    describe('WHEN: cells fail on the server', () => {
      it('THEN: the other cells render, the first error fails the render and the second one is handled', async () => {
        setup({ provide: PLATFORM_ID, useValue: 'server' });
        show([failures[0].column, secondColumn]);
        host.rows.set(publish('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken record');

        expect(texts('nat-table-cell-status')).toStrictEqual(['new', '', 'new']);
        expect(handleError.mock.calls.map(String)).toStrictEqual(['Error: broken record', 'Error: second']);
      });
    });
  });

  describe('GIVEN: a NatTable with a value component', () => {
    describe('WHEN: the value cannot be read and is empty afterwards', () => {
      it('THEN: the component comes back', async () => {
        const [record] = publish('old');
        const components = (): number => queryAll(fixture, 'test-status').length;

        setup();
        host.columns.set([failures[4].column]);
        host.rows.set([record]);
        await fixture.whenStable();
        host.rows.set([unreadable(record)]);
        await expect(fixture.whenStable()).rejects.toThrow('broken record');
        expect(components()).toBe(0);

        host.rows.set([{ ...record, status: '' }]);
        await fixture.whenStable();
        expect(components()).toBe(1);
      });
    });
  });

  describe('GIVEN: a NatTable template whose value cannot be read', () => {
    describe('WHEN: a cell callback takes over and the template comes back', () => {
      it('THEN: the cell shows the callback and is blank again', async () => {
        const template = failures[3].column;

        setup();
        host.projected.set(true);
        host.columns.set([template]);
        host.rows.set(publish('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken record');
        expect(texts('nat-table-cell-status')).toStrictEqual(['new', '', 'new']);

        host.projected.set(false);
        host.columns.set([{ ...template, cell: ({ row }): string => row.id }]);
        await fixture.whenStable();
        expect(texts('nat-table-cell-status')).toStrictEqual(ids);

        host.projected.set(true);
        host.columns.set([template]);
        await expect(fixture.whenStable()).rejects.toThrow('broken record');
        expect(texts('nat-table-cell-status')).toStrictEqual(['new', '', 'new']);
      });
    });
  });

  describe('GIVEN: a NatTable cell that returns a component', () => {
    describe('WHEN: the component cannot be created for one record', () => {
      it('THEN: the other cells show the new records', async () => {
        @Component({ selector: 'test-broken', template: '' })
        class Broken {
          public constructor() {
            throw new Error('broken component');
          }
        }

        setup();
        host.columns.set([
          {
            accessorKey: 'status',
            header: 'Status',
            cell: ({ row }): unknown => (row.original.status === 'new' && row.id === 'a' ? Broken : 'text')
          },
          { accessorKey: 'note', header: 'Note' }
        ]);
        host.rows.set(publish('old'));
        await fixture.whenStable();
        host.rows.set(publish('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken component');

        expect(texts('nat-table-cell-status')).toStrictEqual(['', 'text', 'text']);
        expect(texts('nat-table-cell-note')).toStrictEqual(['new', 'new', 'new']);
      });
    });
  });
});
