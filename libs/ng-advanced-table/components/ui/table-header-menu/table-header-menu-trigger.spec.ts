import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import {
  getByTestId,
  getHeaderActionsMenuButton,
  getOpenMenuItem,
  getOpenMoveMenuItem,
  getOpenPinMenu,
  requireOpenMenu
} from '../../test-helpers/table-dom.helper';
import { TableHost } from '../../test-helpers/table-hosts.helper';

const pressKey = (target: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });

  target.dispatchEvent(event);

  return event;
};

describe('FEATURE: Column menu button', () => {
  let fixture: ComponentFixture<TableHost>;
  let button: HTMLButtonElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(TableHost);
    await fixture.whenStable();
    button = getHeaderActionsMenuButton(fixture, 'name');
    button.focus();
  });

  describe('GIVEN: a closed column menu', () => {
    describe('WHEN: the button renders', () => {
      it('THEN: it says that it opens a menu', () => {
        expect(button.getAttribute('aria-haspopup')).toBe('true');
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);
      });
    });

    describe.each([
      { key: 'Enter', name: 'Enter', item: 'first' },
      { key: ' ', name: 'Space', item: 'first' },
      { key: 'ArrowDown', name: 'ArrowDown', item: 'first' },
      { key: 'ArrowUp', name: 'ArrowUp', item: 'last' }
    ] as const)('WHEN: $name is pressed on the button', ({ key, item }) => {
      it(`THEN: the menu opens with the focus on the ${item} item`, async () => {
        const event = pressKey(button, key);

        await fixture.whenStable();

        const menu = requireOpenMenu();

        expect(event.defaultPrevented).toBe(true);
        expect(menu.getAttribute('role')).toBe('menu');
        expect(button.getAttribute('aria-expanded')).toBe('true');
        expect(button.getAttribute('aria-controls')).toBe(menu.id);
        expect(document.activeElement).toBe(item === 'first' ? getOpenMenuItem('left') : getOpenMoveMenuItem('right'));
      });
    });

    describe.each([{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { repeat: true }])(
      'WHEN: Enter is pressed with %o',
      (init) => {
        it('THEN: the menu stays closed', async () => {
          pressKey(button, 'Enter', init);
          await fixture.whenStable();

          expect(getOpenPinMenu()).toBeNull();
        });
      }
    );
  });

  describe('GIVEN: an open column menu', () => {
    beforeEach(async () => {
      button.click();
      await fixture.whenStable();
    });

    describe('WHEN: the arrow keys are pressed', () => {
      it('THEN: they move between the items', async () => {
        pressKey(getOpenMenuItem('left'), 'ArrowDown');
        await fixture.whenStable();

        expect(document.activeElement).toBe(getOpenMenuItem('right'));
      });
    });

    describe('WHEN: Enter is pressed on an item', () => {
      it('THEN: it runs the action, closes, and returns focus to the button in its new place', async () => {
        pressKey(getOpenMenuItem('left'), 'ArrowDown');
        await fixture.whenStable();
        pressKey(getOpenMenuItem('right'), 'Enter');
        await fixture.whenStable();

        expect(fixture.componentInstance.tableState().columnPinning).toStrictEqual({ start: [], end: ['name'] });
        expect(getOpenPinMenu()).toBeNull();
        expect(document.activeElement).toBe(getHeaderActionsMenuButton(fixture, 'name'));
      });
    });

    describe('WHEN: Escape is pressed in the menu', () => {
      it('THEN: it closes and returns focus to the button', async () => {
        pressKey(getOpenMenuItem('left'), 'Escape');
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(button.getAttribute('aria-expanded')).toBe('false');
        expect(button.hasAttribute('aria-controls')).toBe(false);
        expect(document.activeElement).toBe(button);
      });
    });

    describe('WHEN: the button is pressed again', () => {
      it('THEN: the menu closes', async () => {
        button.click();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
      });
    });

    describe('WHEN: focus moves to another control', () => {
      it('THEN: the menu closes and leaves the focus there', async () => {
        const other = getByTestId('nat-table-header-sort-region');

        other.focus();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(document.activeElement).toBe(other);
      });
    });

    describe('WHEN: the table goes away', () => {
      it('THEN: the menu goes with it', () => {
        fixture.destroy();

        expect(getOpenPinMenu()).toBeNull();
      });
    });
  });
});
