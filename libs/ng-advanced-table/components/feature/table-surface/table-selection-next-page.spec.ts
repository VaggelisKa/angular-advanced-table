import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatGrid, NatTable } from 'ng-advanced-table';
import type { ColumnDef } from 'ng-advanced-table';
import { NAT_EN_CONTROLS_LOCALE_LABELS, provideNatTableControlsLocales } from 'ng-advanced-table/locale';
import type { NatTableControlsLocalesMap } from 'ng-advanced-table/locale';

import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTablePagination } from '../table-pagination/table-pagination';
import { NatTableSurface } from './table-surface';

type Order = { readonly id: string; readonly total: number };

const orders: readonly Order[] = Array.from({ length: 24 }, (_, index) => ({ id: `order-${index}`, total: index * 10 }));
const columns: ColumnDef<Order>[] = [
  { accessorKey: 'id', header: 'Order' },
  { accessorKey: 'total', header: 'Total' }
];

@Component({
  selector: 'test-orders',
  imports: [NatGrid, NatTable, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface [initialState]="{ pagination: { pageIndex: 0, pageSize: 12 } }">
      @if (isGrid()) {
        <nat-grid [columns]="columns()" [data]="orders" accessibleName="Orders" enableRowSelection />
      } @else {
        <nat-table [columns]="columns()" [data]="orders" accessibleName="Orders" enableRowSelection />
      }
      <nat-table-pagination [pageSizeOptions]="[12]" />
    </nat-table-surface>
  `
})
class Orders {
  public readonly isGrid = signal(false);
  public readonly columns = signal(withNatTableSelectionColumn(columns));
  protected readonly orders = orders;
}

describe.each([
  { table: 'NatTable', isGrid: false },
  { table: 'NatGrid', isGrid: true }
])('FEATURE: The next page of a $table with our checkboxes', ({ isGrid }) => {
  let fixture: ComponentFixture<Orders>;
  const locales = signal<NatTableControlsLocalesMap>({});
  let waiting: IdleRequestCallback[];

  const all = <T extends HTMLElement>(testId: string): T[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<T>(`[data-testid="${testId}"]`)
  ];
  const rows = (): HTMLElement[] => all('nat-table-row');
  const boxes = (): HTMLInputElement[] =>
    rows().map((row) => row.querySelector('[data-testid="nat-table-selection-checkbox"]') as HTMLInputElement);
  const runIdle = (): void => {
    while (waiting.length) waiting.shift()?.({ didTimeout: false, timeRemaining: () => 50 });
  };
  const turn = async (to: 'next' | 'previous'): Promise<void> => {
    all(`nat-table-pagination-${to}`)[0].click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    waiting = [];
    vi.stubGlobal('requestIdleCallback', (work: IdleRequestCallback) => waiting.push(work));
    locales.set({});
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideNatTableControlsLocales(locales)] });
    fixture = TestBed.createComponent(Orders);
    fixture.componentInstance.isGrid.set(isGrid);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('GIVEN: a browser that had time to draw its cells ahead', () => {
    it('WHEN: the reader goes there, THEN: the click creates no cells and no checkboxes', async () => {
      runIdle();

      const create = vi.spyOn(document, 'createElement');

      await turn('next');

      expect(create.mock.calls.filter(([name]) => name === 'td' || name === 'input')).toStrictEqual([]);
      expect(boxes().map(({ ariaLabel }) => ariaLabel)).toStrictEqual(
        orders.slice(12).map(({ id }) => expect.stringContaining(id) as string)
      );
    });

    it.each(['the column', 'the language'])(
      'WHEN: the app names the checkboxes for %s, THEN: it is only asked about records that the page shows',
      async (owner) => {
        const name = vi.fn((id: string) => `Pick ${id}`);

        if (owner === 'the column') {
          fixture.componentInstance.columns.set(withNatTableSelectionColumn(columns, { selectRowAriaLabel: ({ id }) => name(id) }));
        } else {
          const selection = { accessibilityLabels: { selectRowAriaLabel: ({ rowId }: { rowId: string }): string => name(rowId) } };

          locales.set({ en: { ...NAT_EN_CONTROLS_LOCALE_LABELS, selection } });
        }

        await fixture.whenStable();

        runIdle();

        await turn('next');

        expect(boxes().map(({ ariaLabel }) => ariaLabel)).toStrictEqual(orders.slice(12).map(({ id }) => `Pick ${id}`));
        expect(new Set(name.mock.calls.flat())).toStrictEqual(new Set(orders.map(({ id }) => id)));
      }
    );

    it('WHEN: the reader ticks records on both pages, THEN: each page shows its own', async () => {
      const ticked = (): number[] => boxes().flatMap(({ checked }, index) => (checked ? [index] : []));

      for (const [index, to] of (['next', 'previous'] as const).entries()) {
        boxes()[index + 3].click();
        await fixture.whenStable();

        runIdle();

        expect(ticked()).toStrictEqual([index + 3]);

        await turn(to);
      }

      expect(ticked()).toStrictEqual([3]);

      await turn('next');

      expect(ticked()).toStrictEqual([4]);
      expect(rows().map((row) => row.dataset['rowId'])).toStrictEqual(orders.slice(12).map(({ id }) => id));
    });
  });
});
