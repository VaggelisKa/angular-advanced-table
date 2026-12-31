import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable } from 'ng-advanced-table';
import { NAT_DA_CONTROLS_LOCALE_LABELS, provideNatTableControlsLocales } from 'ng-advanced-table/locale';

import type { NatTableSelectionColumnOptions } from '../../common/selection.type';
import { withNatTableHeaderActions } from '../../ui/table-header-actions/with-table-header-actions';
import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTableSurface } from './table-surface';

type Task = { readonly id: string; readonly name: string };

const renderers = ['table', 'grid', 'list'] as const;
const isSelectAll = (checkbox: HTMLInputElement): boolean => /all/i.test(checkbox.getAttribute('aria-label') ?? '');

const createColumns = (options?: NatTableSelectionColumnOptions<Task>): ColumnDef<Task, unknown>[] =>
  withNatTableSelectionColumn<Task>([{ accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } }], options);

const createColumnsWithActions = (): ColumnDef<Task, unknown>[] => withNatTableHeaderActions(createColumns());

@Component({
  selector: 'nat-new-columns-host',
  imports: [NatGrid, NatList, NatTable, NatTableSurface],
  template: `
    <nat-table-surface [locale]="locale()">
      @switch (renderer) {
        @case ('table') {
          <nat-table [columns]="columns()" [data]="tasks()" [enableRowSelection]="true" accessibleName="Tasks" />
        }
        @case ('grid') {
          <nat-grid [columns]="columns()" [data]="tasks()" [enableRowSelection]="true" accessibleName="Tasks" />
        }
        @case ('list') {
          <nat-list [columns]="columns()" [data]="tasks()" [enableRowSelection]="true" accessibleName="Tasks" />
        }
      }
    </nat-table-surface>
  `
})
class NewColumnsHost {
  public static renderer: (typeof renderers)[number] = 'table';

  protected readonly renderer = NewColumnsHost.renderer;
  public readonly locale = signal('en');
  public readonly columns = signal(createColumns());
  public readonly tasks = signal<readonly Task[]>([
    { id: 'a', name: 'Plan' },
    { id: 'b', name: 'Build' }
  ]);
}

describe.each(renderers)('FEATURE: selection checkboxes and new columns, renderer %s', (renderer) => {
  let fixture: ComponentFixture<NewColumnsHost>;
  let host: NewColumnsHost;

  const checkboxes = (): HTMLInputElement[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('[data-testid="nat-table-selection-checkbox"]')
    );
  const rowCheckboxes = (): HTMLInputElement[] => checkboxes().filter((checkbox) => !isSelectAll(checkbox));
  // NatList draws the header in every item.
  const selectAll = (): HTMLInputElement => checkboxes().find(isSelectAll) as HTMLInputElement;

  const labels = (): (string | null)[] => rowCheckboxes().map((checkbox) => checkbox.getAttribute('aria-label'));

  beforeEach(async () => {
    NewColumnsHost.renderer = renderer;
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideNatTableControlsLocales({ da: NAT_DA_CONTROLS_LOCALE_LABELS })]
    });
    fixture = TestBed.createComponent(NewColumnsHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('GIVEN: a selection column with the default labels', () => {
    describe('WHEN: the app passes a new column list', () => {
      it('THEN: the rows keep their checkboxes and the focus', async () => {
        const before = rowCheckboxes();

        before[1].focus();
        before[1].click();
        host.columns.set(createColumns());
        await fixture.whenStable();

        expect(before).toHaveLength(2);
        expect(rowCheckboxes().map((checkbox) => before.indexOf(checkbox))).toStrictEqual([0, 1]);
        expect(document.activeElement).toBe(before[1]);
        expect(rowCheckboxes().map((checkbox) => checkbox.checked)).toStrictEqual([false, true]);
      });

      it('THEN: the kept checkboxes follow new rows, a new language and later clicks', async () => {
        host.columns.set(createColumns());
        host.tasks.set([
          { id: 'c', name: 'Test' },
          { id: 'a', name: 'Plan again' }
        ]);
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Select row c', 'Select row a']);

        rowCheckboxes()[1].click();
        await fixture.whenStable();

        expect(rowCheckboxes().map((checkbox) => checkbox.checked)).toStrictEqual([false, true]);

        host.locale.set('da');
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Vælg række c', 'Vælg række a']);
      });
    });

    describe.each([
      ['alone', createColumns],
      ['in header actions', createColumnsWithActions]
    ])('WHEN: the app passes a new column list while select-all has focus, %s', (_, create) => {
      it('THEN: select-all keeps the focus and follows the selection and a new language', async () => {
        host.columns.set(create());
        await fixture.whenStable();

        const before = selectAll();

        before.focus();
        host.columns.set(create());
        await fixture.whenStable();

        expect(document.activeElement).toBe(before);
        expect(before.isConnected).toBe(true);

        rowCheckboxes()[0].click();
        await fixture.whenStable();

        expect(before.indeterminate).toBe(true);

        before.click();
        await fixture.whenStable();

        expect(rowCheckboxes().map((checkbox) => checkbox.checked)).toStrictEqual([true, true]);

        host.locale.set('da');
        await fixture.whenStable();

        expect(before.getAttribute('aria-label')).toBe('Vælg alle rækker');
      });
    });

    describe('WHEN: the new column list has its own select-all label', () => {
      it('THEN: select-all switches to that label and back', async () => {
        host.columns.set(createColumns({ selectAllAriaLabel: 'Pick all tasks' }));
        await fixture.whenStable();

        expect(selectAll().getAttribute('aria-label')).toBe('Pick all tasks');

        host.columns.set(createColumns({ selectAllAriaLabel: 'Choose all tasks' }));
        await fixture.whenStable();

        expect(selectAll().getAttribute('aria-label')).toBe('Choose all tasks');

        host.columns.set(createColumns());
        await fixture.whenStable();

        expect(selectAll().getAttribute('aria-label')).toBe('Select all rows');
      });
    });

    describe('WHEN: the new column list has its own row labels', () => {
      it('THEN: the checkboxes switch to those labels and back', async () => {
        host.columns.set(createColumns({ selectRowAriaLabel: (row) => `Pick ${row.original.name}` }));
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Pick Plan', 'Pick Build']);

        host.columns.set(createColumns({ selectRowAriaLabel: (row) => `Choose ${row.original.name}` }));
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Choose Plan', 'Choose Build']);

        host.columns.set(createColumns());
        await fixture.whenStable();

        expect(labels()).toStrictEqual(['Select row a', 'Select row b']);
      });
    });
  });
});
