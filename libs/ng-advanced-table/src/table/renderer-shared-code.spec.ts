import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { NatTableAccessibilityText } from 'ng-advanced-table/locale';

import type { ColumnDef } from '../common/table-features.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatList } from '../list/list';
import { NatTable } from '../static-table/static-table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatGrid } from './table';

const renderers = ['grid', 'table', 'list', 'navigable list'] as const;

const allTexts: NatTableAccessibilityText = {
  tableSummary: () => 'Summary.',
  listSummary: () => 'Summary.',
  description: 'Description.',
  keyboardInstructions: ' Move. ',
  listKeyboardInstructions: ' Move. ',
  reorderKeyboardInstructions: ' Reorder. ',
  resizeKeyboardInstructions: ' Resize. '
};

@Component({
  selector: 'test-shared-code-host',
  imports: [NatGrid, NatList, NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [accessibilityText]="text()" [enableColumnResizing]="resizing()" [enableReordering]="reordering()">
      @if (shown()) {
        @switch (renderer()) {
          @case ('grid') {
            <nat-grid [columns]="columns()" [data]="rows" accessibleName="Services">
              <ng-template natTableCell="status">status</ng-template>
            </nat-grid>
          }
          @case ('table') {
            <nat-table [columns]="columns()" [data]="rows" accessibleName="Services">
              <ng-template natTableCell="status">status</ng-template>
            </nat-table>
          }
          @default {
            <nat-list [columns]="columns()" [data]="rows" [enableItemNavigation]="renderer() !== 'list'" accessibleName="Services">
              <ng-template natTableCell="status">status</ng-template>
            </nat-list>
          }
        }
      }
    </nat-table-surface>
  `
})
class SharedCodeHost {
  public readonly renderer = signal<(typeof renderers)[number]>('grid');
  public readonly shown = signal(true);
  public readonly text = signal(allTexts);
  public readonly resizing = signal(true);
  public readonly reordering = signal(true);
  public readonly columns = signal<readonly ColumnDef<Row, unknown>[]>(columns);
  protected readonly rows = buildRows(2);
}

describe('FEATURE: code that all renderers share', () => {
  let fixture: ComponentFixture<SharedCodeHost>;

  const describedElement = (): HTMLElement => queryRequired(fixture, 'table, [data-testid="nat-list"]');

  /** The texts that `aria-describedby` points to. */
  const descriptions = (): string[] => {
    const ids = describedElement().getAttribute('aria-describedby') ?? '';

    return ids.split(' ').map((id) => queryRequired(fixture, `[id="${id}"]`).textContent.trim());
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(SharedCodeHost);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each(renderers)('GIVEN: a %s', (renderer) => {
    const instructions = { grid: 'Move. Reorder. Resize.', table: null, list: null, 'navigable list': 'Move.' }[renderer];

    beforeEach(() => {
      fixture.componentInstance.renderer.set(renderer);
    });

    describe('WHEN: every hidden text has content', () => {
      it('THEN: it is described by each text that it renders, in reading order', async () => {
        await fixture.whenStable();

        expect(descriptions()).toStrictEqual(['Summary.', 'Description.', ...(instructions ? [instructions] : [])]);
      });
    });

    describe('WHEN: some of the texts are blank', () => {
      it('THEN: it leaves those out, and the attribute when none is left', async () => {
        fixture.componentInstance.text.set({
          ...allTexts,
          tableSummary: () => ' ',
          listSummary: () => ' ',
          reorderKeyboardInstructions: ' '
        });
        fixture.componentInstance.resizing.set(false);
        await fixture.whenStable();

        expect(descriptions()).toStrictEqual(['Description.', ...(instructions ? ['Move.'] : [])]);

        fixture.componentInstance.reordering.set(false);
        fixture.componentInstance.text.set({
          tableSummary: () => '',
          listSummary: () => '',
          description: '',
          keyboardInstructions: '',
          listKeyboardInstructions: ''
        });
        await fixture.whenStable();

        expect(describedElement().hasAttribute('aria-describedby')).toBe(false);
      });
    });

    describe('WHEN: it is removed while the surface stays', () => {
      it('THEN: controls of that surface no longer find a table', async () => {
        await fixture.whenStable();

        const service = fixture.debugElement.query(By.directive(TestTableSurface)).injector.get(NatTableService);

        expect(service.controller()).not.toBeNull();

        fixture.componentInstance.shown.set(false);
        await fixture.whenStable();

        expect(service.controller()).toBeNull();
      });
    });

    describe('WHEN: a column with a cell template leaves', () => {
      it('THEN: it warns once that the template matches no column', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        fixture.componentInstance.columns.set([]);
        await fixture.whenStable();

        expect(warn).not.toHaveBeenCalled();

        fixture.componentInstance.columns.set(columns);
        await fixture.whenStable();

        expect(warn).not.toHaveBeenCalled();

        fixture.componentInstance.columns.set(columns.slice(0, 2));
        await fixture.whenStable();
        fixture.componentInstance.columns.set(columns.slice(0, 1));
        await fixture.whenStable();

        expect(warn.mock.calls).toStrictEqual([[expect.stringContaining('natTableCell="status" matches no column id')]]);
      });
    });
  });
});
