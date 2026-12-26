import { NgTemplateOutlet } from '@angular/common';
import { Component, input, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { NatTableService } from '../domain-logic/table.service';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';

type Renderer = 'NatGrid' | 'NatList';

@Component({
  selector: 'test-sub-header-control-keys-host',
  imports: [NatGrid, NatList, NgTemplateOutlet, NatTableSubHeaderTemplate],
  providers: [NatTableService],
  template: `
    @if (renderer() === 'NatGrid') {
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Services" subHeaderColumn="status">
        <ng-template let-value natTableSubHeader>
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: value }" />
        </ng-template>
      </nat-grid>
    } @else {
      <nat-list [columns]="columns" [data]="rows" accessibleName="Services" enableItemNavigation subHeaderColumn="status">
        <ng-template let-value natTableSubHeader>
          <ng-container [ngTemplateOutlet]="controls" [ngTemplateOutletContext]="{ $implicit: value }" />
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
class SubHeaderControlKeysHost {
  public readonly renderer = input<Renderer>('NatGrid');
  protected readonly columns = columns;
  protected readonly rows = buildRows(6);
}

const NAVIGATION_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

describe.each<Renderer>(['NatGrid', 'NatList'])('FEATURE: keyboard control of a sub-header template in %s', (renderer) => {
  let fixture: ComponentFixture<SubHeaderControlKeysHost>;

  const press = async (key: string): Promise<KeyboardEvent> => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });

    document.activeElement?.dispatchEvent(event);
    await fixture.whenStable();

    return event;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubHeaderControlKeysHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
    fixture = TestBed.createComponent(SubHeaderControlKeysHost);
    fixture.componentRef.setInput('renderer', renderer);
    await fixture.whenStable();
  });

  describe.each(['text', 'select', 'slider', 'combobox', 'editor'])('GIVEN: focus on a %s control', (control) => {
    describe.each(NAVIGATION_KEYS)('WHEN: the reader presses %s', (key) => {
      it('THEN: the control gets the key and keeps focus', async () => {
        const element = queryRequired(fixture, `[data-testid="${control}-Healthy"]`);

        element.focus();

        const event = await press(key);

        expect(event.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(element);
      });
    });

    describe('WHEN: the reader presses Escape and then ArrowDown', () => {
      it('THEN: focus goes to the sub-header cell and then to the first row of the group', async () => {
        const element = queryRequired(fixture, `[data-testid="${control}-Healthy"]`);
        const row = element.closest('tr, li');

        element.focus();
        await press('Escape');

        expect(document.activeElement).toBe(element.closest('[ngGridCell]'));

        await press('ArrowDown');

        expect(document.activeElement?.closest('tr, li')).toBe(row?.nextElementSibling);
      });
    });
  });

  describe.each(['checkbox', 'button'])('GIVEN: focus on a %s, which does not use the arrow keys', (control) => {
    describe('WHEN: the reader presses ArrowDown', () => {
      it('THEN: focus moves to the first row of the group', async () => {
        const element = queryRequired(fixture, `[data-testid="${control}-Healthy"]`);

        element.focus();
        await press('ArrowDown');

        expect(document.activeElement?.closest('tr, li')).toBe(element.closest('tr, li')?.nextElementSibling);
      });
    });
  });
});
