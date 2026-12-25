import type { Provider } from '@angular/core';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { NatTableIntl } from 'ng-advanced-table/locale';
import {
  NAT_DA_LOCALE_LABELS,
  NAT_EN_LOCALE_LABELS,
  NAT_FI_LOCALE_LABELS,
  NAT_NB_LOCALE_LABELS,
  NAT_SV_LOCALE_LABELS,
  provideNatTableLocales
} from 'ng-advanced-table/locale';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

type Item = { readonly id: string; readonly even: boolean };

const buildItems = (count: number): Item[] =>
  Array.from({ length: count }, (_, index) => ({ id: `R${index}`, even: index % 2 === 0 }));

@Component({
  selector: 'test-static-locale-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface [locale]="locale()" [state]="state()">
      <nat-table [columns]="columns" [data]="items()" accessibleName="Orders" enableRowSelection />
    </nat-table-surface>
  `
})
class StaticLocaleHost {
  public readonly items = signal(buildItems(50));
  public readonly locale = signal<string | undefined>(undefined);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly columns: ColumnDef<Item>[] = [
    { accessorKey: 'id', header: 'Code' },
    { accessorKey: 'even', header: 'Even', filterFn: (row, id, value) => row.getValue(id) === value }
  ];
}

const summary = (fixture: ComponentFixture<StaticLocaleHost>): string =>
  queryRequired(fixture, '[data-testid="nat-table-summary"]').textContent.trim();

const announcement = (fixture: ComponentFixture<StaticLocaleHost>): string =>
  queryRequired(fixture, '[data-testid="nat-table-live-region"]').textContent.trim();

const render = async (locale: string | undefined, providers: Provider[] = []): Promise<ComponentFixture<StaticLocaleHost>> => {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });

  const fixture = TestBed.createComponent(StaticLocaleHost);

  fixture.componentInstance.locale.set(locale);
  await fixture.whenStable();

  return fixture;
};

const setState = async (fixture: ComponentFixture<StaticLocaleHost>, state: Partial<NatTableUserState>): Promise<string> => {
  fixture.componentInstance.state.set(state);
  await fixture.whenStable();

  return announcement(fixture);
};

/** Every screen-reader text of one session that contains a number. */
const readTexts = async (locale: string, labels: NatTableIntl): Promise<string[]> => {
  const fixture = await render(locale, [provideNatTableLocales({ [locale]: labels })]);

  return [
    summary(fixture),
    await setState(fixture, { rowSelection: { R1: true, R2: true } }),
    await setState(fixture, { columnFilters: [{ id: 'even', value: true }] }),
    summary(fixture),
    await setState(fixture, { columnVisibility: { even: false } }),
    summary(fixture)
  ];
};

describe('FEATURE: NatTable localized screen-reader text', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('GIVEN: a small table in a shipped locale', () => {
    describe('WHEN: it opens and its selection, filter and columns change', () => {
      it.each([
        ['en', NAT_EN_LOCALE_LABELS],
        ['en-GB', NAT_EN_LOCALE_LABELS],
        ['da-DK', NAT_DA_LOCALE_LABELS],
        ['fi', NAT_FI_LOCALE_LABELS],
        ['nb-NO', NAT_NB_LOCALE_LABELS],
        ['no', NAT_NB_LOCALE_LABELS],
        ['sv', NAT_SV_LOCALE_LABELS]
      ])('THEN: every summary and announcement in %s matches one formatted by Intl', async (locale, labels) => {
        const texts = await readTexts(locale, labels);
        const expected = await readTexts(locale, {
          ...labels,
          formatNumber: (value, options, id) => new Intl.NumberFormat(id, options).format(value)
        });

        expect(texts).toStrictEqual(expected);
        expect(texts.every((text) => /\d/.test(text))).toBe(true);
        expect(new Set(texts).size).toBe(texts.length);
      });
    });

    describe('WHEN: it opens and the user selects and filters rows', () => {
      it('THEN: the texts are ready at once and no number formatter was created', async () => {
        const numberFormat = vi.spyOn(Intl, 'NumberFormat');
        const fixture = await render(undefined);

        expect(summary(fixture)).toBe('Showing 50 rows, 2 visible columns.');
        await expect(setState(fixture, { rowSelection: { R1: true } })).resolves.toBe('1 row selected.');
        await expect(setState(fixture, { columnFilters: [{ id: 'even', value: true }] })).resolves.toContain('25');
        expect(numberFormat).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: its row count grows to 1,000', () => {
      it('THEN: the summary uses the separator of the locale', async () => {
        const fixture = await render('sv', [provideNatTableLocales({ sv: NAT_SV_LOCALE_LABELS })]);

        fixture.componentInstance.items.set(buildItems(1000));
        await fixture.whenStable();

        expect(summary(fixture)).toContain(new Intl.NumberFormat('sv').format(1000));
        expect(summary(fixture)).not.toContain('1000');
      });
    });
  });

  describe('GIVEN: a locale that writes numbers with its own digits', () => {
    describe('WHEN: the table opens and a row is selected', () => {
      it('THEN: the summary and the announcement use those digits', async () => {
        const fixture = await render('ar-EG', [provideNatTableLocales({ 'ar-EG': {} })]);

        expect(summary(fixture)).toContain('٥٠');
        await expect(setState(fixture, { rowSelection: { R1: true } })).resolves.toBe('١ row selected.');
      });
    });
  });
});
