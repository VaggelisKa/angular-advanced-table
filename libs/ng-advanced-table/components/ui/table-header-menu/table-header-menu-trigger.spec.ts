import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { MoveScrollHost } from '../../test-helpers/move-scroll-host.helper';
import {
  getByTestId,
  getHeaderActionsMenuButton,
  getHeaderColumnIds,
  getOpenMenuItem,
  getOpenMoveMenuItem,
  getOpenPinMenu,
  requireOpenMenu
} from '../../test-helpers/table-dom.helper';
import { ShadowRootHost } from '../../test-helpers/table-header-hosts-sort-actions.helper';
import { TableHost } from '../../test-helpers/table-hosts.helper';
import { NatTableHeaderMenuLoader } from './table-header-menu-loader.service';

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

    describe('WHEN: focus goes nowhere, as after a click on the page', () => {
      it('THEN: the menu closes and focus returns to the button', async () => {
        getOpenMenuItem('left').blur();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(document.activeElement).toBe(button);
      });
    });

    describe('WHEN: the overlay closes by itself', () => {
      it('THEN: the button shows the menu as closed', async () => {
        // The CDK overlay listens on the body and checks the key code.
        pressKey(document.body, 'Escape', { keyCode: 27 });
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(button.getAttribute('aria-expanded')).toBe('false');
      });
    });

    describe('WHEN: the table goes away', () => {
      it('THEN: the menu goes with it', () => {
        fixture.destroy();

        expect(getOpenPinMenu()).toBeNull();
      });
    });
  });

  describe('GIVEN: a menu that is opening', () => {
    describe('WHEN: focus moves from the button to another control first', () => {
      it('THEN: the menu closes and does not take the focus', async () => {
        await TestBed.inject(NatTableHeaderMenuLoader).load();

        const other = getByTestId('nat-table-header-sort-region');

        button.click();
        other.focus();
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBeNull();
        expect(document.activeElement).toBe(other);
      });
    });
  });
});

describe('FEATURE: Column menu button in a static table', () => {
  let fixture: ComponentFixture<MoveScrollHost>;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MoveScrollHost);
    fixture.componentInstance.isStatic.set(true);
    await fixture.whenStable();
  });

  describe('GIVEN: an open column menu', () => {
    it('THEN: its button is out of the tab order until the menu closes', async () => {
      const button = getHeaderActionsMenuButton(fixture, 'region');

      button.focus();
      button.click();
      await fixture.whenStable();

      expect(button.tabIndex).toBe(-1);

      pressKey(getOpenMenuItem('left', 'region'), 'Escape');
      await fixture.whenStable();

      expect(button.tabIndex).toBe(0);
    });

    it.each([
      { columnId: 'region', item: 'nat-table-header-move-right-region', order: ['name', 'status', 'region'] },
      { columnId: 'status', item: 'nat-table-header-move-left-status', order: ['name', 'status', 'region'] },
      { columnId: 'region', item: 'nat-table-header-pin-right-region', order: ['name', 'status', 'region'] },
      { columnId: 'status', item: 'nat-table-header-pin-left-status', order: ['name', 'status', 'region'] }
    ])('THEN: focus stays on the button when $item moves its column', async ({ columnId, item, order }) => {
      getHeaderActionsMenuButton(fixture, columnId).click();
      await fixture.whenStable();
      getByTestId(item).click();
      await fixture.whenStable();

      expect(getHeaderColumnIds(fixture)).toStrictEqual(order);
      expect(document.activeElement).toBe(getHeaderActionsMenuButton(fixture, columnId));
    });
  });
});

describe('FEATURE: Column menu button in a shadow root', () => {
  describe('GIVEN: a browser that places the menu next to its button', () => {
    // jsdom has no popovers, so the overlay would go to the document body.
    const showPopover = vi.fn<() => void>();
    const { prototype } = HTMLElement;
    let button: HTMLElement | undefined;

    beforeEach(() => {
      Object.assign(prototype, { showPopover, hidePopover: vi.fn<() => void>() });
    });

    afterEach(() => {
      // jsdom does not drop focus when a shadow root is removed, and then throws on `:focus` in later specs.
      button?.focus();
      button?.blur();
      Reflect.deleteProperty(prototype, 'showPopover');
      Reflect.deleteProperty(prototype, 'hidePopover');
    });

    describe('WHEN: the button is pressed', () => {
      it('THEN: the menu stays open with the focus on the first item', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });

        const fixture = TestBed.createComponent(ShadowRootHost);

        await fixture.whenStable();

        const shadowRoot = (fixture.nativeElement as HTMLElement).shadowRoot as ShadowRoot;

        button = getByTestId('nat-table-header-actions-menu-name', shadowRoot);

        button.focus();
        button.click();
        await fixture.whenStable();

        expect(showPopover).toHaveBeenCalledTimes(1);
        expect(getByTestId('nat-table-header-menu-name', shadowRoot)).toBeTruthy();
        expect(shadowRoot.activeElement).toBe(getByTestId('nat-table-header-pin-left-name', shadowRoot));
        expect(button.getAttribute('aria-expanded')).toBe('true');
      });
    });
  });
});
