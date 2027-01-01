import { Component, ErrorHandler, PLATFORM_ID, provideZonelessChangeDetection, signal } from '@angular/core';
import type { Provider } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import type { NatListItemLayout } from './common/list-layout.type';
import { NatList } from './list';

type Order = { id: string; note: string; status: string };

@Component({
  selector: 'test-failing-field-host',
  imports: [NatList, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-list
        [columns]="columns()"
        [data]="rows()"
        [enableItemNavigation]="navigation()"
        [itemLayout]="layout()"
        accessibleName="Orders">
        @if (projected()) {
          <ng-template let-value natTableCell="status">{{ value }}</ng-template>
        }
      </nat-list>
    </nat-table-surface>
    <span data-testid="after">{{ rows()[0].note }}</span>
  `
})
class FailingFieldHost {
  public readonly navigation = signal(false);
  public readonly layout = signal<NatListItemLayout>('grid');
  public readonly projected = signal(false);
  public readonly rows = signal<Order[]>([]);
  public readonly columns = signal<ColumnDef<Order>[]>([]);
}

@Component({ selector: 'test-broken', template: '' })
class Broken {
  public constructor() {
    throw new Error('broken record');
  }
}

const ids = ['a', 'b', 'c'];
const note: ColumnDef<Order> = { accessorKey: 'note', header: 'Note' };
const publish = (value: string): Order[] => ids.map((id) => ({ id, note: value, status: value }));

const publishUnreadable = (value: string): Order[] => {
  const orders = publish(value);

  Object.defineProperty(orders[1], 'status', {
    enumerable: true,
    get: () => {
      throw new Error('broken record');
    }
  });

  return orders;
};

const readStatus = ({ id, status }: Order): string => {
  if (id === 'b' && status === 'new') throw new Error('broken record');

  return status;
};

type Failure = { kind: string; column: Partial<ColumnDef<Order>>; projected?: boolean; layout?: NatListItemLayout };

const failures: Failure[] = [
  { kind: 'a cell callback', column: { cell: ({ row }) => readStatus(row.original) } },
  { kind: 'the getter behind a text field', column: {} },
  { kind: 'an accessor function', column: { accessorFn: readStatus } },
  { kind: 'the accessor of a projected template', column: { accessorFn: readStatus }, projected: true },
  {
    kind: 'the callback of a field without a visible label',
    column: { cell: ({ row }) => readStatus(row.original), meta: { hiddenHeaderLabel: 'Status' } },
    layout: 'flow'
  },
  {
    kind: 'a component',
    column: { cell: ({ row }): unknown => (row.original.id === 'b' && row.original.note === 'new' ? Broken : row.original.note) }
  }
];

describe('FEATURE: a list field that throws', () => {
  let fixture: ComponentFixture<FailingFieldHost>;
  let host: FailingFieldHost;
  let handleError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

  const texts = (columnId: string): string[] =>
    queryAll(fixture, '[data-testid="nat-list-field"]')
      .filter(({ dataset }) => dataset['columnId'] === columnId)
      .map((field) => (field.querySelector('[data-testid="nat-list-field-value"]') as HTMLElement).textContent.trim());

  const after = (): string => queryAll(fixture, '[data-testid="after"]')[0].textContent;

  const setup = (...providers: Provider[]): void => {
    handleError = vi.fn<(error: unknown) => void>();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }, ...providers]
    });
    fixture = TestBed.createComponent(FailingFieldHost);
    host = fixture.componentInstance;
  };

  const show = ({ column, projected = false, layout = 'grid' }: Omit<Failure, 'kind'>): void => {
    host.projected.set(projected);
    host.layout.set(layout);
    host.columns.set([{ id: 'status', accessorKey: 'status', header: 'Status', ...column } as ColumnDef<Order>, note]);
  };

  describe.each([false, true])('GIVEN: a list with item navigation: %s', (navigation) => {
    describe.each(failures)('WHEN: $kind throws for one of the new records', (failure) => {
      const broken = failure.kind.startsWith('the getter') ? publishUnreadable : publish;

      it('THEN: everything else shows the new records, the error is reported once and the field recovers', async () => {
        setup();
        show(failure);
        host.navigation.set(navigation);
        host.rows.set(publish('old'));
        await fixture.whenStable();
        expect(texts('status')).toStrictEqual(['old', 'old', 'old']);

        host.rows.set(broken('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken record');

        expect(texts('status')).toStrictEqual(['new', '', 'new']);
        expect(texts('note')).toStrictEqual(['new', 'new', 'new']);
        expect(after()).toBe('new');

        // Draws the fields again with the record that fails.
        host.columns.update((columns) => columns.toReversed());
        await fixture.whenStable();
        expect(texts('status')).toStrictEqual(['new', '', 'new']);
        expect(handleError).toHaveBeenCalledOnce();

        host.rows.set(publish('newer'));
        await fixture.whenStable();
        expect(texts('status')).toStrictEqual(['newer', 'newer', 'newer']);
        expect(handleError).toHaveBeenCalledOnce();
      });

      it('THEN: the first render shows the other fields and recovers', async () => {
        setup();
        show(failure);
        host.navigation.set(navigation);
        host.rows.set(broken('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken record');

        expect(texts('status')).toStrictEqual(['new', '', 'new']);
        expect(texts('note')).toStrictEqual(['new', 'new', 'new']);

        host.rows.set(publish('newer'));
        await fixture.whenStable();
        expect(texts('status')).toStrictEqual(['newer', 'newer', 'newer']);
        expect(handleError).toHaveBeenCalledOnce();
      });
    });
  });

  describe('GIVEN: a cell callback that reads a signal', () => {
    describe('WHEN: the signal makes it fail, fail in another way and recover', () => {
      it('THEN: the other items follow the signal and each failure is reported', async () => {
        const label = signal('x');

        setup();
        show({
          column: {
            cell: ({ row }): string => {
              if (row.original.id === 'a' && label().startsWith('!')) throw new Error(label());

              return label();
            }
          }
        });
        host.rows.set(publish('old'));
        await fixture.whenStable();

        for (const text of ['!1', '!2']) {
          label.set(text);
          await expect(fixture.whenStable()).rejects.toThrow(text);
          expect(texts('status')).toStrictEqual(['', text, text]);
        }

        label.set('y');
        await fixture.whenStable();
        expect(texts('status')).toStrictEqual(['y', 'y', 'y']);
      });
    });
  });

  describe('GIVEN: a page that the server renders', () => {
    describe('WHEN: fields fail', () => {
      it('THEN: the other fields render and the first error still fails the render', async () => {
        setup({ provide: PLATFORM_ID, useValue: 'server' });
        show(failures[0]);
        host.rows.set(publish('new'));
        await expect(fixture.whenStable()).rejects.toThrow('broken record');

        expect(texts('status')).toStrictEqual(['new', '', 'new']);
        expect(handleError).toHaveBeenCalledOnce();
      });
    });
  });
});
