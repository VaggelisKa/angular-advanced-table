import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid, NatTable } from 'ng-advanced-table';
import {
  NAT_DA_CONTROLS_LOCALE_LABELS,
  NAT_EN_CONTROLS_LOCALE_LABELS,
  NAT_TABLE_CONTROLS_INTL,
  provideNatTableControlsLocales
} from 'ng-advanced-table/locale';
import type { NatTableControlsLocalesMap } from 'ng-advanced-table/locale';

import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTableSurface } from './table-surface';

type Task = { readonly id: string; readonly name: string };

const columns: ColumnDef<Task, unknown>[] = [{ accessorKey: 'name', header: 'Name', meta: { rowHeader: true } }];

@Component({
  selector: 'nat-selection-labels-host',
  imports: [NatGrid, NatTable, NatTableSurface],
  template: `
    <nat-table-surface [locale]="locale()" data-testid="tasks">
      @if (isGrid) {
        <nat-grid [columns]="columns" [data]="tasks()" [enableRowSelection]="true" accessibleName="Tasks" />
      } @else {
        <nat-table [columns]="columns" [data]="tasks()" [enableRowSelection]="true" accessibleName="Tasks" />
      }
    </nat-table-surface>
  `
})
class SelectionLabelsHost {
  public static isGrid = false;

  protected readonly isGrid = SelectionLabelsHost.isGrid;
  protected readonly columns = withNatTableSelectionColumn(columns);
  public readonly locale = signal('en');
  public readonly tasks = signal<readonly Task[]>([
    { id: 'a', name: 'Plan' },
    { id: 'b', name: 'Build' }
  ]);
}

describe.each([
  ['NatTable', false],
  ['NatGrid', true]
])('FEATURE: selection checkboxes in %s', (_name, isGrid) => {
  const locales = signal<NatTableControlsLocalesMap>({});
  let fixture: ComponentFixture<SelectionLabelsHost>;

  const labels = (): (string | null)[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid="tasks"] input'), (checkbox) =>
      checkbox.getAttribute('aria-label')
    );

  beforeEach(async () => {
    SelectionLabelsHost.isGrid = isGrid;
    locales.set({ da: NAT_DA_CONTROLS_LOCALE_LABELS });
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideNatTableControlsLocales(locales)] });
    fixture = TestBed.createComponent(SelectionLabelsHost);
    await fixture.whenStable();
  });

  describe('GIVEN: a table with a selection column', () => {
    describe('WHEN: the language changes', () => {
      it('THEN: every checkbox gets the labels of the new language', async () => {
        expect(labels()).toStrictEqual(['Select all rows', 'Select row a', 'Select row b']);

        fixture.componentInstance.locale.set('da-DK');
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Vælg alle rækker', 'Vælg række a', 'Vælg række b']);
      });
    });

    describe('WHEN: the app replaces the labels of the active language', () => {
      it('THEN: every checkbox gets the new labels', async () => {
        locales.set({
          en: {
            selection: { accessibilityLabels: { selectAllAriaLabel: 'Pick all', selectRowAriaLabel: ({ rowId }) => `Pick ${rowId}` } }
          }
        });
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Pick all', 'Pick a', 'Pick b']);
      });
    });

    describe('WHEN: the rows are checked again', () => {
      it('THEN: no checkbox reads the labels of other controls', async () => {
        const readPager = vi.fn(() => NAT_EN_CONTROLS_LOCALE_LABELS.pager);
        const english = Object.defineProperty({ ...NAT_EN_CONTROLS_LOCALE_LABELS }, 'pager', { enumerable: true, get: readPager });

        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [provideZonelessChangeDetection(), { provide: NAT_TABLE_CONTROLS_INTL, useValue: { locales: { en: english } } }]
        });
        fixture = TestBed.createComponent(SelectionLabelsHost);
        await fixture.whenStable();
        fixture.componentInstance.tasks.update((tasks) => [...tasks, { id: 'c', name: 'Ship' }]);
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Select all rows', 'Select row a', 'Select row b', 'Select row c']);
        expect(readPager).not.toHaveBeenCalled();
      });
    });
  });
});
