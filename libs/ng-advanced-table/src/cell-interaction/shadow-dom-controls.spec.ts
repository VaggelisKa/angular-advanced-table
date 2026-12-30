import { Component, ViewEncapsulation, input, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { NatTableUserState } from '../common/table-state.type';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';

type Renderer = 'NatGrid' | 'NatList';

@Component({
  selector: 'test-shadow-button',
  encapsulation: ViewEncapsulation.ShadowDom,
  template: '<button data-testid="archive" type="button">Archive</button>'
})
class ShadowButton {}

@Component({
  selector: 'test-shadow-controls-host',
  imports: [NatGrid, NatList, NatTableCellTemplate, ShadowButton, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      @if (renderer() === 'NatGrid') {
        <nat-grid [columns]="columns" [data]="rows()" accessibleName="Services">
          <ng-template natTableCell="region"><test-shadow-button data-testid="shadow-button" /></ng-template>
        </nat-grid>
      } @else {
        <nat-list [columns]="columns" [data]="rows()" accessibleName="Services" enableItemNavigation>
          <ng-template natTableCell="region"><test-shadow-button data-testid="shadow-button" /></ng-template>
        </nat-list>
      }
    </nat-table-surface>
  `
})
class ShadowControlsHost {
  public readonly renderer = input<Renderer>('NatGrid');
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly rows = signal(buildRows(3));
  protected readonly columns = columns;
}

describe('FEATURE: a control with shadow DOM in a cell', () => {
  let fixture: ComponentFixture<ShadowControlsHost>;

  const shadowButtons = (): HTMLElement[] => queryAll(fixture, '[data-testid="shadow-button"]');

  const focusButton = async (renderer: Renderer, row: number): Promise<HTMLElement> => {
    fixture.componentRef.setInput('renderer', renderer);
    await fixture.whenStable();

    const host = shadowButtons()[row];

    host.shadowRoot?.querySelector<HTMLElement>('[data-testid="archive"]')?.focus();
    await fixture.whenStable();
    expect(document.activeElement).toBe(host);

    return host;
  };

  const press = async (key: string): Promise<void> => {
    document.activeElement?.shadowRoot?.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true })
    );
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ShadowControlsHost);
    await fixture.whenStable();
  });

  // jsdom does not drop focus when a shadow root is removed, and then throws on `:focus` in later specs.
  afterEach(() => {
    const control = document.activeElement?.shadowRoot?.activeElement;

    if (control instanceof HTMLElement) control.blur();
  });

  describe('GIVEN: focus on the control in the second row of a NatGrid', () => {
    describe.each([
      { key: 'ArrowDown', row: 2, columnId: 'region' },
      { key: 'ArrowUp', row: 0, columnId: 'region' },
      { key: 'Home', row: 1, columnId: 'name' }
    ])('WHEN: the reader presses $key', ({ key, row, columnId }) => {
      it(`THEN: focus moves from there to ${columnId} in row ${row}`, async () => {
        await focusButton('NatGrid', 1);
        await press(key);

        expect(document.activeElement).toBe(queryAll(fixture, `[data-testid="nat-table-cell-${columnId}"]`)[row]);
      });
    });

    describe('WHEN: the reader goes to the next cell and back', () => {
      it('THEN: the cell itself gets focus', async () => {
        await focusButton('NatGrid', 1);
        await press('ArrowDown');
        document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(document.activeElement).toBe(queryAll(fixture, '[data-testid="nat-table-cell-region"]')[1]);
      });
    });

    describe('WHEN: its column moves', () => {
      it('THEN: the control keeps focus', async () => {
        const host = await focusButton('NatGrid', 1);

        fixture.componentInstance.state.set({ columnOrder: ['region', 'name'] });
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-cell-region"]')[1].previousElementSibling).toBeNull();
        expect(document.activeElement).toBe(host);
      });
    });
  });

  describe.each<{ renderer: Renderer; rowTestId: string }>([
    { renderer: 'NatGrid', rowTestId: 'nat-table-row' },
    { renderer: 'NatList', rowTestId: 'nat-list-item' }
  ])('GIVEN: an app with focus listeners on a $renderer and on its rows', ({ renderer, rowTestId }) => {
    describe('WHEN: the control gets and loses focus', () => {
      it('THEN: they see the control inside the shadow root as the origin', async () => {
        fixture.componentRef.setInput('renderer', renderer);
        await fixture.whenStable();

        const origins: (EventTarget | undefined)[] = [];

        for (const element of [queryAll(fixture, `[data-testid="${rowTestId}"]`)[1], fixture.nativeElement as HTMLElement]) {
          for (const type of ['focusin', 'focusout']) element.addEventListener(type, (event) => origins.push(event.composedPath()[0]));
        }

        const button = (await focusButton(renderer, 1)).shadowRoot?.querySelector<HTMLElement>('[data-testid="archive"]');

        button?.blur();

        expect(origins).toStrictEqual([button, button, button, button]);
      });
    });
  });

  describe('GIVEN: focus on the control in a NatList with item navigation', () => {
    describe('WHEN: its item moves', () => {
      it('THEN: the control keeps focus', async () => {
        const host = await focusButton('NatList', 1);

        fixture.componentInstance.rows.update(([first, second, third]) => [third, first, second]);
        await fixture.whenStable();

        expect(shadowButtons()[2]).toBe(host);
        expect(document.activeElement).toBe(host);
      });
    });
  });
});
