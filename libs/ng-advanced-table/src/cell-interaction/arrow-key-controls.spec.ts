import { NgTemplateOutlet } from '@angular/common';
import { Component, input, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import { NatTableService } from '../domain-logic/table.service';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';

type Renderer = 'NatGrid' | 'NatList';

@Component({
  selector: 'test-arrow-key-controls-host',
  imports: [NatGrid, NatList, NatTableCellTemplate, NatTableSubHeaderTemplate, NgTemplateOutlet],
  providers: [NatTableService],
  template: `
    @if (renderer() === 'NatGrid') {
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Services" subHeaderColumn="status">
        <ng-template let-value natTableSubHeader>
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: value }" />
        </ng-template>
        <ng-template [natTableCellOf]="columns" let-row="row" natTableCell="region">
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: row.original.name }" />
        </ng-template>
      </nat-grid>
    } @else {
      <nat-list [columns]="columns" [data]="rows" accessibleName="Services" enableItemNavigation subHeaderColumn="status">
        <ng-template let-value natTableSubHeader>
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: value }" />
        </ng-template>
        <ng-template [natTableCellOf]="columns" let-row="row" natTableCell="region">
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: row.original.name }" />
        </ng-template>
      </nat-list>
    }

    <ng-template #controls let-value>
      <input [attr.data-testid]="'text-' + value" aria-label="Note" />
      <select [attr.data-testid]="'select-' + value" aria-label="Owner"></select>
      <div [attr.data-testid]="'slider-' + value" aria-label="Weight" aria-valuenow="1" role="slider" tabindex="0"></div>
      <button
        [attr.data-testid]="'combobox-' + value"
        aria-controls="regions"
        aria-expanded="false"
        aria-label="Region"
        role="combobox"
        type="button"></button>
      <div [attr.data-testid]="'editor-' + value" aria-label="Text" contenteditable role="group" tabindex="0"></div>
      <input [attr.data-testid]="'checkbox-' + value" aria-label="Done" type="checkbox" />
      <button [attr.data-testid]="'button-' + value" type="button">Archive</button>
    </ng-template>
  `
})
class ArrowKeyControlsHost {
  public readonly renderer = input<Renderer>('NatGrid');
  protected readonly columns = columns;
  protected readonly rows = buildRows(6);
}

const NAVIGATION_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

/**
 * The controls carry their group or row name as suffix: the first sub-header, and the cell in its
 * first row.
 */
const PLACES = [
  { place: 'a sub-header', suffix: 'Healthy' },
  { place: 'a normal cell', suffix: 'Alpha' }
];

describe.each<Renderer>(['NatGrid', 'NatList'])('FEATURE: arrow keys in the controls of a %s cell', (renderer) => {
  let fixture: ComponentFixture<ArrowKeyControlsHost>;

  const press = async (key: string): Promise<KeyboardEvent> => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });

    document.activeElement?.dispatchEvent(event);
    await fixture.whenStable();

    return event;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ArrowKeyControlsHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(ArrowKeyControlsHost);
    fixture.componentRef.setInput('renderer', renderer);
    await fixture.whenStable();
  });

  describe.each(PLACES)('GIVEN: controls in $place', ({ suffix }) => {
    describe.each(['text', 'select', 'slider', 'combobox', 'editor'])('AND: focus on a %s control', (control) => {
      describe.each(NAVIGATION_KEYS)('WHEN: the reader presses %s', (key) => {
        it('THEN: the control gets the key and keeps focus', async () => {
          const element = queryRequired(fixture, `[data-testid="${control}-${suffix}"]`);

          element.focus();

          const event = await press(key);

          expect(event.defaultPrevented).toBe(false);
          expect(document.activeElement).toBe(element);
        });
      });

      describe('WHEN: the control handles ArrowDown itself and cancels it', () => {
        it('THEN: focus still stays on the control', async () => {
          const element = queryRequired(fixture, `[data-testid="${control}-${suffix}"]`);

          element.addEventListener('keydown', (event) => event.preventDefault());
          element.focus();
          await press('ArrowDown');

          expect(document.activeElement).toBe(element);
        });
      });

      describe('WHEN: the reader presses Escape and then ArrowDown', () => {
        it('THEN: focus goes to the cell and then to the next row', async () => {
          const element = queryRequired(fixture, `[data-testid="${control}-${suffix}"]`);

          element.focus();
          await press('Escape');

          expect(document.activeElement).toBe(element.closest('[ngGridCell]'));

          await press('ArrowDown');

          expect(document.activeElement?.closest('tr, li')).toBe(element.closest('tr, li')?.nextElementSibling);
        });
      });
    });

    describe.each(['checkbox', 'button'])('AND: focus on a %s, which does not use the arrow keys', (control) => {
      describe('WHEN: the reader presses ArrowDown', () => {
        it('THEN: focus moves to the next row', async () => {
          const element = queryRequired(fixture, `[data-testid="${control}-${suffix}"]`);

          element.focus();
          await press('ArrowDown');

          expect(document.activeElement?.closest('tr, li')).toBe(element.closest('tr, li')?.nextElementSibling);
        });
      });
    });
  });
});

@Component({
  selector: 'test-header-filter',
  template: `<input aria-label="Filter services" data-testid="header-filter" />`
})
class HeaderFilter {}

@Component({
  selector: 'test-header-filter-host',
  imports: [NatGrid, TestTableSurface],
  template: `
    <nat-table-surface enableColumnResizing enableReordering>
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Services" />
    </nat-table-surface>
  `
})
class HeaderFilterHost {
  protected readonly columns: ColumnDef<Row, unknown>[] = [
    { accessorKey: 'name', header: () => flexRenderComponent(HeaderFilter), size: 180, meta: { label: 'Service', rowHeader: true } },
    { accessorKey: 'region', header: 'Region', size: 140, meta: { label: 'Region' } }
  ];

  protected readonly rows = buildRows(2);
}

describe('FEATURE: arrow keys in a filter input in a NatGrid header', () => {
  describe.each([
    { shortcut: 'Alt+ArrowRight, which resizes a column', init: { key: 'ArrowRight', altKey: true } },
    { shortcut: 'Control+Shift+ArrowRight, which moves a column', init: { key: 'ArrowRight', ctrlKey: true, shiftKey: true } }
  ])('WHEN: the reader presses $shortcut', ({ init }) => {
    it('THEN: the input gets the key and the column does not change', async () => {
      await TestBed.configureTestingModule({
        imports: [HeaderFilterHost],
        providers: [provideZonelessChangeDetection()]
      }).compileComponents();
      const fixture = TestBed.createComponent(HeaderFilterHost);

      await fixture.whenStable();

      const filter = queryRequired(fixture, '[data-testid="header-filter"]');
      const headers = queryAll(fixture, '[data-testid^="nat-table-header-"]');
      const widths = headers.map((header) => header.style.width);
      const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });

      filter.focus();
      filter.dispatchEvent(event);
      await fixture.whenStable();

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(filter);
      expect(queryAll(fixture, '[data-testid^="nat-table-header-"]')).toStrictEqual(headers);
      expect(headers.map((header) => header.style.width)).toStrictEqual(widths);
    });
  });
});
