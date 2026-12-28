import { Component, ErrorHandler, input, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NatTableService } from '../domain-logic/table.service';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';

type Renderer = 'NatGrid' | 'NatList' | 'NatList with item navigation';

@Component({
  selector: 'test-autofill-host',
  imports: [NatGrid, NatList, NatTableCellTemplate],
  providers: [NatTableService],
  template: `
    @if (renderer() === 'NatGrid') {
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Services">
        <ng-template [natTableCellOf]="columns" natTableCell="region">
          <input aria-label="City" autocomplete="address-level2" data-testid="city" />
        </ng-template>
      </nat-grid>
    } @else {
      <nat-list
        [columns]="columns"
        [data]="rows"
        [enableItemNavigation]="renderer() === 'NatList with item navigation'"
        accessibleName="Services">
        <ng-template [natTableCellOf]="columns" natTableCell="region">
          <input aria-label="City" autocomplete="address-level2" data-testid="city" />
        </ng-template>
      </nat-list>
    }
  `
})
class AutofillHost {
  public readonly renderer = input.required<Renderer>();
  protected readonly columns = columns;
  protected readonly rows = buildRows(1);
}

describe.each<Renderer>(['NatGrid', 'NatList', 'NatList with item navigation'])('FEATURE: autofill in a %s cell', (renderer) => {
  describe('GIVEN: an input with focus', () => {
    describe('WHEN: the browser fills it in, which sends a keydown without a key', () => {
      it('THEN: nothing fails and the input keeps focus', async () => {
        const handleError = vi.fn<(error: unknown) => void>();
        const reportError = vi.fn<(event: ErrorEvent) => void>((event) => event.preventDefault());

        await TestBed.configureTestingModule({
          imports: [AutofillHost],
          providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }]
        }).compileComponents();
        const fixture = TestBed.createComponent(AutofillHost);

        fixture.componentRef.setInput('renderer', renderer);
        await fixture.whenStable();

        const city = queryRequired(fixture, '[data-testid="city"]');

        window.addEventListener('error', reportError);
        onTestFinished(() => window.removeEventListener('error', reportError));
        city.focus();
        city.dispatchEvent(new Event('keydown', { bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(handleError).not.toHaveBeenCalled();
        expect(reportError).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(city);
      });
    });
  });
});
