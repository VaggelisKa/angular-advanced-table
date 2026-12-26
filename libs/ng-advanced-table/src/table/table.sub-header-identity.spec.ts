import { Component, computed, input, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { SortingState } from '@tanstack/angular-table';

import type { NatTableUserState } from '../common/table-state.type';
import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { NatGrid } from './table';

const renderers = ['grid', 'table', 'table with components', 'list', 'navigable list'] as const;

@Component({ selector: 'test-region', template: '{{ value() }}' })
class Region {
  public readonly value = input.required<unknown>();
}

// Makes NatTable put a component boundary around each row.
const componentColumns = columns.map((column) =>
  column.meta?.label === 'Region' ? { ...column, meta: { ...column.meta, staticValueComponent: Region } } : column
);

const row = (id: string, status: string, throughput: number): Row => ({
  id,
  name: id,
  region: 'eu',
  status: status as Row['status'],
  throughput
});

// Sorting by throughput gives each group another first row.
const services: readonly Row[] = [
  row('a1', 'Alert', 1),
  row('a2', 'Alert', 2),
  row('a3', 'Alert', 3),
  row('h1', 'Healthy', 1),
  row('h2', 'Healthy', 2),
  row('p1', 'Pending', 1),
  row('p2', 'Pending', 2)
];

const descending: SortingState = [{ id: 'throughput', desc: true }];

@Component({
  selector: 'test-sub-header-identity-host',
  imports: [NatGrid, NatList, NatTable, NatTableCellTemplate, NatTableSubHeaderTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      @switch (renderer()) {
        @case ('grid') {
          <nat-grid #table [columns]="columns()" [data]="rows()" [subHeaderColumn]="group()" accessibleName="Services">
            <ng-template let-first="row" let-value natTableSubHeader>
              <input [attr.aria-label]="value" [attr.data-first-row]="first.id" data-testid="draft" />
            </ng-template>
            <ng-template let-index="rowIndex" natTableCell="throughput">{{ index }}</ng-template>
          </nat-grid>
        }
        @case ('list') {
          <nat-list #table [columns]="columns()" [data]="rows()" [subHeaderColumn]="group()" accessibleName="Services">
            <ng-template let-first="row" let-value natTableSubHeader>
              <input [attr.aria-label]="value" [attr.data-first-row]="first.id" data-testid="draft" />
            </ng-template>
            <ng-template let-index="rowIndex" natTableCell="throughput">{{ index }}</ng-template>
          </nat-list>
        }
        @case ('navigable list') {
          <nat-list
            #table
            [columns]="columns()"
            [data]="rows()"
            [subHeaderColumn]="group()"
            accessibleName="Services"
            enableItemNavigation>
            <ng-template let-first="row" let-value natTableSubHeader>
              <input [attr.aria-label]="value" [attr.data-first-row]="first.id" data-testid="draft" />
            </ng-template>
            <ng-template let-index="rowIndex" natTableCell="throughput">{{ index }}</ng-template>
          </nat-list>
        }
        @default {
          <nat-table #table [columns]="columns()" [data]="rows()" [subHeaderColumn]="group()" accessibleName="Services">
            <ng-template let-first="row" let-value natTableSubHeader>
              <input [attr.aria-label]="value" [attr.data-first-row]="first.id" data-testid="draft" />
            </ng-template>
            <ng-template let-index="rowIndex" natTableCell="throughput">{{ index }}</ng-template>
          </nat-table>
        }
      }
    </nat-table-surface>
  `
})
class SubHeaderIdentityHost {
  public readonly renderer = signal<(typeof renderers)[number]>('grid');
  public readonly rows = signal(services);
  public readonly group = signal<string | undefined>('status');
  public readonly columns = computed(() => (this.renderer() === 'table with components' ? componentColumns : columns));
  public readonly table = viewChild.required<{ patchState: (state: Partial<NatTableUserState>) => void }>('table');
}

describe('FEATURE: sub-headers that keep their content', () => {
  let fixture: ComponentFixture<SubHeaderIdentityHost>;

  const inputOf = (group: string): HTMLInputElement => queryRequired(fixture, `[data-testid="draft"][aria-label="${group}"]`);

  /** Every sub-header in display order: its group, the first row it was given, and the text in its input. */
  const subHeaders = (): string[] =>
    queryAll<HTMLInputElement>(fixture, '[data-testid="draft"]').map(
      (draft) => `${draft.ariaLabel ?? ''} ${draft.dataset['firstRow'] ?? ''} ${draft.value}`
    );

  const rowElements = (): HTMLElement[] => queryAll(fixture, '[data-row-id]');
  const rowIds = (): (string | undefined)[] => rowElements().map(({ dataset }) => dataset['rowId']);

  /** What a cell template got as the position of its row. */
  const rowIndexes = (): (string | undefined)[] => rowElements().map((element) => /\d+$/u.exec(element.textContent.trim())?.[0]);

  const draft = (group: string): HTMLInputElement => {
    const element = inputOf(group);

    element.focus();
    element.value = 'draft';

    return element;
  };

  const sort = async (sorting: SortingState): Promise<void> => {
    fixture.componentInstance.table().patchState({ sorting });
    await fixture.whenStable();
  };

  describe.each(renderers)('GIVEN: a %s with an input in every sub-header', (renderer) => {
    beforeEach(async () => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      fixture = TestBed.createComponent(SubHeaderIdentityHost);
      fixture.componentInstance.renderer.set(renderer);
      await fixture.whenStable();
    });

    describe('WHEN: a sort gives every group another first row', () => {
      it.each(['Alert', 'Healthy', 'Pending'])('THEN: the input of %s keeps its text and focus', async (group) => {
        const element = draft(group);

        await sort(descending);

        expect(inputOf(group)).toBe(element);
        expect(element.value).toBe('draft');
        expect(document.activeElement).toBe(element);
      });

      it('THEN: each sub-header shows the new first row of its group, above that row', async () => {
        draft('Healthy');
        await sort(descending);

        expect(subHeaders()).toStrictEqual(['Alert a3 ', 'Healthy h2 draft', 'Pending p2 ']);
        expect(rowIds()).toStrictEqual(['a3', 'a2', 'a1', 'h2', 'h1', 'p2', 'p1']);
        expect(
          queryAll(fixture, '[data-testid$="sub-header-row"], [data-testid$="sub-header"]').map(
            ({ nextElementSibling }) => (nextElementSibling as HTMLElement).dataset['rowId']
          )
        ).toStrictEqual(['a3', 'h2', 'p2']);
      });

      it('THEN: cell templates still count rows without the sub-headers', async () => {
        await sort(descending);

        expect(rowIndexes()).toStrictEqual(['0', '1', '2', '3', '4', '5', '6']);
      });
    });

    describe('WHEN: the first row of a group leaves', () => {
      it('THEN: the sub-header stays with its other rows', async () => {
        const element = draft('Healthy');

        fixture.componentInstance.rows.set(services.filter(({ id }) => id !== 'h1'));
        await fixture.whenStable();

        expect(inputOf('Healthy')).toBe(element);
        expect(document.activeElement).toBe(element);
        expect(subHeaders()).toStrictEqual(['Alert a1 ', 'Healthy h2 draft', 'Pending p1 ']);
      });
    });

    describe('WHEN: a group gets another name', () => {
      it('THEN: the input in its sub-header stays, as the name can come from there', async () => {
        const element = draft('Healthy');

        fixture.componentInstance.rows.set(
          services.map((item) => (item.status === 'Healthy' ? row(item.id, 'Fine', item.throughput) : item))
        );
        await fixture.whenStable();

        expect(inputOf('Fine')).toBe(element);
        expect(document.activeElement).toBe(element);
        expect(subHeaders()).toStrictEqual(['Alert a1 ', 'Fine h1 draft', 'Pending p1 ']);
      });

      it('THEN: the input keeps focus when the name moves the group', async () => {
        const element = draft('Alert');

        fixture.componentInstance.rows.set(
          services.map((item) => (item.status === 'Alert' ? row(item.id, 'Zed', item.throughput) : item))
        );
        await fixture.whenStable();

        expect(document.activeElement).toBe(element);
        expect(subHeaders()).toStrictEqual(['Healthy h1 ', 'Pending p1 ', 'Zed a1 draft']);
      });
    });

    describe('WHEN: another column forms the groups', () => {
      it('THEN: no input moves to a group of the other column, even with the same value or first row', async () => {
        fixture.componentInstance.rows.set([
          { ...row('a1', 'Alert', 1), region: 'Healthy' },
          { ...row('h1', 'Healthy', 1), region: 'eu' }
        ]);
        await fixture.whenStable();
        draft('Alert');
        draft('Healthy');

        fixture.componentInstance.group.set('region');
        await fixture.whenStable();

        expect(subHeaders()).toStrictEqual(['eu h1 ', 'Healthy a1 ']);
      });
    });

    describe('WHEN: grouping is turned off and on again', () => {
      it('THEN: the rows stay and the sub-headers start over', async () => {
        const before = rowElements();

        draft('Healthy');
        fixture.componentInstance.group.set(undefined);
        await fixture.whenStable();
        expect(subHeaders()).toStrictEqual([]);
        expect(rowElements().every((element, index) => element === before[index])).toBe(true);

        fixture.componentInstance.group.set('status');
        await fixture.whenStable();
        expect(subHeaders()).toStrictEqual(['Alert a1 ', 'Healthy h1 ', 'Pending p1 ']);
        expect(rowElements().every((element, index) => element === before[index])).toBe(true);
      });
    });
  });
});
