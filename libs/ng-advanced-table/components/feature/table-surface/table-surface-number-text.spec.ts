import type { Provider } from '@angular/core';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableQueryState, NatTableViewState } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable } from 'ng-advanced-table';
import type { NatTableControlsIntl, NatTableIntl, NatTableNumberFormatter } from 'ng-advanced-table/locale';
import {
  NAT_DA_CONTROLS_LOCALE_LABELS,
  NAT_DA_LOCALE_LABELS,
  NAT_EN_CONTROLS_LOCALE_LABELS,
  NAT_EN_LOCALE_LABELS,
  NAT_FI_CONTROLS_LOCALE_LABELS,
  NAT_FI_LOCALE_LABELS,
  NAT_NB_CONTROLS_LOCALE_LABELS,
  NAT_NB_LOCALE_LABELS,
  NAT_SV_CONTROLS_LOCALE_LABELS,
  NAT_SV_LOCALE_LABELS,
  provideNatTableControlsLocales,
  provideNatTableLocales
} from 'ng-advanced-table/locale';

import { NatTableColumnVisibility } from '../table-column-visibility/table-column-visibility';
import { NatTablePageSize } from '../table-page-size/table-page-size';
import { NatTablePager } from '../table-pager/table-pager';
import { NatTablePagination } from '../table-pagination/table-pagination';
import { NatTableSurface } from './table-surface';

type Item = { readonly id: string; readonly even: boolean };
type Renderer = 'table' | 'grid' | 'list';

const intlNumberFormat = Intl.NumberFormat;

/** Spied constructors cannot be arrows. */
function createNumberFormat(locale?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  return intlNumberFormat(locale, options);
}

const formatWithIntl: NatTableNumberFormatter = (value, options, locale) => new Intl.NumberFormat(locale, options).format(value);

const columns: ColumnDef<Item, unknown>[] = [
  { accessorKey: 'id', header: 'Code' },
  { accessorKey: 'even', header: 'Even', filterFn: (row, id, value) => row.getValue(id) === value }
];

@Component({
  selector: 'nat-number-text-host',
  imports: [
    NatGrid,
    NatList,
    NatTable,
    NatTableColumnVisibility,
    NatTablePageSize,
    NatTablePager,
    NatTablePagination,
    NatTableSurface
  ],
  template: `
    <nat-table-surface [locale]="locale()" [(query)]="query" [(state)]="state">
      <nat-table-column-visibility />
      <nat-table-page-size />
      <nat-table-pager />
      <nat-table-pagination />
      @switch (renderer()) {
        @case ('table') {
          <nat-table [columns]="columns" [data]="items" accessibleName="Orders" enableRowSelection />
        }
        @case ('grid') {
          <nat-grid [columns]="columns" [data]="items" accessibleName="Orders" enableRowSelection />
        }
        @case ('list') {
          <nat-list [columns]="columns" [data]="items" accessibleName="Orders" enableRowSelection />
        }
      }
    </nat-table-surface>
  `
})
class NumberTextHost {
  protected readonly columns = columns;
  protected readonly items: Item[] = Array.from({ length: 50 }, (_, index) => ({ id: `R${index}`, even: index % 2 === 0 }));
  public readonly locale = signal('en');
  public readonly renderer = signal<Renderer>('table');
  public readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 1, pageSize: 10 } });
  public readonly state = signal<Partial<NatTableViewState>>({});
}

/** All text and every accessible name, which hold the counts a screen reader gets. */
const readText = (fixture: ComponentFixture<NumberTextHost>): string[] => {
  const root = fixture.nativeElement as HTMLElement;
  const names = Array.from(root.querySelectorAll('[aria-label]'), (element) => element.getAttribute('aria-label') ?? '');

  return [root.textContent, ...names];
};

const readSession = async (renderer: Renderer, locale: string, providers: Provider[]): Promise<string[][]> => {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });

  const fixture = TestBed.createComponent(NumberTextHost);
  const host = fixture.componentInstance;
  const steps = [
    (): void => host.renderer.set(renderer),
    (): void => host.state.set({ rowSelection: { R1: true, R2: true } }),
    (): void => host.query.set({ columnFilters: [{ id: 'even', value: true }], pagination: { pageIndex: 0, pageSize: 10 } }),
    (): void => host.query.set({ pagination: { pageIndex: 1, pageSize: 25 } }),
    (): void => host.state.set({ columnVisibility: { even: false } })
  ];
  const texts: string[][] = [];

  host.locale.set(locale);

  for (const step of steps) {
    step();
    await fixture.whenStable();
    texts.push(readText(fixture));
  }

  return texts;
};

const provideLabels = (locale: string, labels: NatTableIntl, controls: NatTableControlsIntl): Provider[] => [
  provideNatTableLocales({ [locale]: labels }),
  provideNatTableControlsLocales({ [locale]: controls })
];

describe('FEATURE: numbers in a small table and its paging and column controls', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN: a 50-row table with paging and column controls in a shipped locale', () => {
    describe('WHEN: the table opens, selects, filters, pages and hides a column', () => {
      it.each([
        ['table', 'en', NAT_EN_LOCALE_LABELS, NAT_EN_CONTROLS_LOCALE_LABELS],
        ['grid', 'en-GB', NAT_EN_LOCALE_LABELS, NAT_EN_CONTROLS_LOCALE_LABELS],
        ['list', 'en', NAT_EN_LOCALE_LABELS, NAT_EN_CONTROLS_LOCALE_LABELS],
        ['grid', 'da', NAT_DA_LOCALE_LABELS, NAT_DA_CONTROLS_LOCALE_LABELS],
        ['list', 'da-DK', NAT_DA_LOCALE_LABELS, NAT_DA_CONTROLS_LOCALE_LABELS],
        ['grid', 'fi', NAT_FI_LOCALE_LABELS, NAT_FI_CONTROLS_LOCALE_LABELS],
        ['list', 'fi', NAT_FI_LOCALE_LABELS, NAT_FI_CONTROLS_LOCALE_LABELS],
        ['table', 'nb-NO', NAT_NB_LOCALE_LABELS, NAT_NB_CONTROLS_LOCALE_LABELS],
        ['list', 'no', NAT_NB_LOCALE_LABELS, NAT_NB_CONTROLS_LOCALE_LABELS],
        ['table', 'sv', NAT_SV_LOCALE_LABELS, NAT_SV_CONTROLS_LOCALE_LABELS],
        ['list', 'sv', NAT_SV_LOCALE_LABELS, NAT_SV_CONTROLS_LOCALE_LABELS]
      ] as const)(
        'THEN: nat-%s in %s shows the same text as Intl without a number formatter',
        async (renderer, locale, labels, controls) => {
          const formatText = vi.fn(formatWithIntl);
          const formatControls = vi.fn(formatWithIntl);
          const expected = await readSession(
            renderer,
            locale,
            provideLabels(locale, { ...labels, formatNumber: formatText }, { ...controls, formatNumber: formatControls })
          );

          // Without these, a locale that is no longer found would compare English with English.
          expect(formatText).toHaveBeenCalledWith(50, undefined, locale);
          expect(formatControls).toHaveBeenCalledWith(50, undefined, locale);

          // The first formatter on a page is slow to create, so opening a small table must not need
          // one.
          const numberFormat = vi.spyOn(Intl, 'NumberFormat').mockImplementation(createNumberFormat);
          const actual = await readSession(renderer, locale, provideLabels(locale, labels, controls));

          expect(numberFormat).not.toHaveBeenCalled();
          expect(actual).toStrictEqual(expected);
          expect(new Set(actual.map((texts) => texts.join('\n'))).size).toBe(actual.length);
        }
      );
    });
  });
});
