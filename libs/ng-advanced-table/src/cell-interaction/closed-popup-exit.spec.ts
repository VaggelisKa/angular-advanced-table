import { ApplicationRef, Component, createComponent, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { ListHost } from '../test-helpers/list-hosts.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { TableHost, createTableHostFixture } from '../test-helpers/table-hosts.helper';

type MenuButtonOptions = {
  readonly expanded?: boolean;
  readonly role?: string;
  /** The button acts on the key itself, such as to cancel a pending opening. */
  readonly usesKey?: boolean;
};

/** Keeps Escape to itself, as `ngMenuTrigger` does. */
const addMenuButton = (parent: HTMLElement, { expanded = false, role, usesKey = false }: MenuButtonOptions = {}): HTMLElement => {
  const button = document.createElement('button');

  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', String(expanded));

  if (role) button.setAttribute('role', role);

  button.addEventListener('keydown', (event) => {
    event.stopPropagation();

    if (usesKey) event.preventDefault();
  });
  parent.append(button);

  return button;
};

@Component({
  selector: 'button[testMenuButton]',
  template: '',
  host: {
    'aria-haspopup': 'true',
    '[attr.aria-expanded]': 'expanded()',
    '(keydown)': '$event.stopPropagation()'
  }
})
class RenderedMenuButton {
  public readonly expanded = signal(true);
}

const pressEscape = (target: HTMLElement): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

  target.focus();
  target.dispatchEvent(event);

  return event;
};

describe('FEATURE: Escape on a menu button in a cell', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TableHost, ListHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
  });

  describe('GIVEN: a NatGrid header cell with a menu button', () => {
    let fixture: ComponentFixture<TableHost>;
    let header: HTMLElement;

    beforeEach(async () => {
      ({ fixture } = await createTableHostFixture({}));
      await fixture.whenStable();
      header = queryRequired(fixture, '[data-testid="nat-table-header-status"]');
    });

    describe('WHEN: the menu is closed', () => {
      it('THEN: focus returns to the cell and the key does nothing else', () => {
        const event = pressEscape(addMenuButton(header));

        expect(document.activeElement).toBe(header);
        expect(event.defaultPrevented).toBe(true);
      });

      it('THEN: the key on a button in a nested grid is left to that grid', () => {
        const nestedGrid = document.createElement('nat-grid');
        const nestedCell = document.createElement('div');

        nestedCell.setAttribute('role', 'gridcell');
        nestedCell.tabIndex = -1;
        nestedCell.append('Value');
        nestedGrid.append(nestedCell);
        header.append(nestedGrid);

        const button = addMenuButton(nestedCell);

        pressEscape(button);

        expect(document.activeElement).toBe(button);
      });

      it('THEN: focus stays when the button used the key itself', () => {
        const button = addMenuButton(header, { usesKey: true });

        pressEscape(button);

        expect(document.activeElement).toBe(button);
      });
    });

    describe('WHEN: the menu has closed but the button still says that it is open', () => {
      it('THEN: focus returns to the cell', () => {
        const button = document.createElement('button');
        const appRef = TestBed.inject(ApplicationRef);

        header.append(button);

        const { hostView, instance } = createComponent(RenderedMenuButton, {
          environmentInjector: appRef.injector,
          hostElement: button
        });

        appRef.attachView(hostView);
        appRef.tick();
        // Any later event would let zone.js render before the key.
        button.focus();
        instance.expanded.set(false);

        expect(button.getAttribute('aria-expanded')).toBe('true');

        pressEscape(button);

        expect(document.activeElement).toBe(header);
      });
    });

    describe('WHEN: the menu is open', () => {
      it('THEN: the key is left to the button', () => {
        const button = addMenuButton(header, { expanded: true });

        pressEscape(button);

        expect(document.activeElement).toBe(button);
      });

      it('THEN: the key on an item with a closed submenu is left to the menu', () => {
        const menu = document.createElement('div');

        menu.setAttribute('role', 'menu');
        header.append(menu);

        const item = addMenuButton(menu, { role: 'menuitem' });

        pressEscape(item);

        expect(document.activeElement).toBe(item);
      });
    });
  });

  describe('GIVEN: a NatList item with a closed menu button', () => {
    describe('WHEN: Escape is pressed on the button', () => {
      it('THEN: focus returns to the item', async () => {
        const fixture = TestBed.createComponent(ListHost);

        fixture.componentInstance.enableItemNavigation.set(true);
        await fixture.whenStable();

        const item = queryRequired(fixture, '[data-testid="nat-list-item-cell"]');

        pressEscape(addMenuButton(item));

        expect(document.activeElement).toBe(item);
      });
    });
  });
});
