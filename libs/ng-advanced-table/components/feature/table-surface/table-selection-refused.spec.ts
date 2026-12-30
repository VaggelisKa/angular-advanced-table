import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, NatTableUserState } from 'ng-advanced-table';
import { NatGrid, NatList, NatTable } from 'ng-advanced-table';

import { withNatTableSelectionColumn } from '../../ui/table-selection/with-table-selection-column';
import { NatTableSurface } from './table-surface';

type Task = { readonly id: string; readonly name: string };

const renderers = ['table', 'grid', 'list'] as const;
const columns = withNatTableSelectionColumn<Task>([
  { accessorKey: 'name', header: 'Name', meta: { label: 'Name', rowHeader: true } } satisfies ColumnDef<Task>
]);

@Component({
  selector: 'nat-refused-selection-host',
  imports: [NatGrid, NatList, NatTable, NatTableSurface],
  template: `
    <nat-table-surface [state]="state()" data-testid="tasks" (stateChange)="onStateChange($event)">
      @switch (renderer) {
        @case ('table') {
          <nat-table
            [columns]="columns"
            [data]="tasks"
            [enableRowSelection]="selectable()"
            [selectionMode]="selectionMode()"
            accessibleName="Tasks" />
        }
        @case ('grid') {
          <nat-grid
            [columns]="columns"
            [data]="tasks"
            [enableRowSelection]="selectable()"
            [selectionMode]="selectionMode()"
            accessibleName="Tasks" />
        }
        @case ('list') {
          <nat-list
            [columns]="columns"
            [data]="tasks"
            [enableRowSelection]="selectable()"
            [selectionMode]="selectionMode()"
            accessibleName="Tasks" />
        }
      }
    </nat-table-surface>
  `
})
class RefusedSelectionHost {
  public static renderer: (typeof renderers)[number] = 'table';

  protected readonly renderer = RefusedSelectionHost.renderer;
  protected readonly columns = columns;
  protected readonly tasks: readonly Task[] = [
    { id: 'a', name: 'Plan' },
    { id: 'b', name: 'Build' }
  ];

  public readonly state = signal<Partial<NatTableUserState>>({ rowSelection: {} });
  public readonly selectable = signal(true);
  public readonly selectionMode = signal<'single' | 'multiple'>('multiple');
  public accepts = true;

  protected onStateChange({ rowSelection }: Partial<NatTableUserState>): void {
    if (this.accepts && rowSelection) this.state.set({ rowSelection });
  }
}

describe.each(renderers)('FEATURE: refused selection changes, renderer %s', (renderer) => {
  let fixture: ComponentFixture<RefusedSelectionHost>;
  let host: RefusedSelectionHost;

  const checkbox = (label: string): HTMLInputElement =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('[data-testid="tasks"] input')).find(
      (input) => input.getAttribute('aria-label') === label
    ) as HTMLInputElement;

  const rowTicks = (): boolean[] => ['Select row a', 'Select row b'].map((label) => checkbox(label).checked);

  beforeEach(async () => {
    RefusedSelectionHost.renderer = renderer;
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(RefusedSelectionHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('GIVEN: row selection is off', () => {
    describe('WHEN: a row checkbox is clicked', () => {
      it('THEN: it stays unticked', async () => {
        host.selectable.set(false);
        await fixture.whenStable();
        checkbox('Select row a').click();
        await fixture.whenStable();

        expect(rowTicks()).toStrictEqual([false, false]);
      });
    });
  });

  describe('GIVEN: an app that refuses selection changes', () => {
    beforeEach(async () => {
      host.accepts = false;
      host.state.set({ rowSelection: { a: true } });
      await fixture.whenStable();
    });

    describe('WHEN: row checkboxes are clicked', () => {
      it('THEN: the ticks still match the selection', async () => {
        checkbox('Select row a').click();
        checkbox('Select row b').click();
        await fixture.whenStable();

        expect(rowTicks()).toStrictEqual([true, false]);
      });

      it('THEN: a selection that the app sets later still shows', async () => {
        checkbox('Select row b').click();
        await fixture.whenStable();
        host.state.set({ rowSelection: { b: true } });
        await fixture.whenStable();

        expect(rowTicks()).toStrictEqual([false, true]);
      });
    });

    describe.skipIf(renderer === 'list')('WHEN: the select-all checkbox is clicked', () => {
      it('THEN: it still shows a partial selection', async () => {
        checkbox('Select all rows').click();
        await fixture.whenStable();

        expect(checkbox('Select all rows').checked).toBe(false);
        expect(checkbox('Select all rows').indeterminate).toBe(true);
      });
    });
  });

  describe('GIVEN: clicks that arrive before the table renders again', () => {
    describe('WHEN: two rows are clicked in single mode', () => {
      it('THEN: only the selected row is ticked', async () => {
        host.selectionMode.set('single');
        await fixture.whenStable();
        checkbox('Select row a').click();
        checkbox('Select row b').click();
        await fixture.whenStable();

        expect(host.state().rowSelection).toStrictEqual({ b: true });
        expect(rowTicks()).toStrictEqual([false, true]);
      });
    });

    describe('WHEN: the same row is clicked twice', () => {
      it('THEN: it ends up neither selected nor ticked', async () => {
        checkbox('Select row a').click();
        checkbox('Select row a').click();
        await fixture.whenStable();

        expect(host.state().rowSelection).toStrictEqual({});
        expect(rowTicks()).toStrictEqual([false, false]);
      });
    });
  });
});
