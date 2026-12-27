import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatToolbarItem } from '../../ui/toolbar-item/toolbar-item.directive';
import { NatTableToolbar } from './table-toolbar';

/**
 * Every test here locks an internal @angular/aria behavior the toolbar patches or relies on. When
 * one fails after an @angular/aria bump, re-verify the toolbar's patches.
 *
 * Slot DOM order: A, search (start) | B (center) | C, D (end).
 */
@Component({
  selector: 'nat-aria-integration-host',
  imports: [NatTableToolbar, NatToolbarItem],
  template: `
    <nat-table-toolbar>
      <button id="item-a" natToolbarItem natToolbarItemPosition="start" type="button">A</button>
      <button id="item-b" natToolbarItem natToolbarItemPosition="center" type="button">B</button>
      <button id="item-c" natToolbarItem type="button">C</button>
      @if (showD()) {
        <button id="item-d" natToolbarItem type="button">D</button>
      }
      <input aria-label="Filter" id="search" natToolbarItem natToolbarItemPosition="start" type="search" />
    </nat-table-toolbar>
  `
})
class AriaIntegrationHost {
  public readonly showD = signal(true);
}

describe('FEATURE: NatTableToolbar @angular/aria integration', () => {
  let fixture: ComponentFixture<AriaIntegrationHost>;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()]
    });
    fixture = TestBed.createComponent(AriaIntegrationHost);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  const element = (domId: string): HTMLElement => {
    return (fixture.nativeElement as HTMLElement).querySelector(`#${domId}`) as HTMLElement;
  };

  const focusItem = async (domId: string): Promise<void> => {
    element(domId).focus();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const dispatchKeydown = (target: HTMLElement, key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });

    target.dispatchEvent(event);

    return event;
  };

  const dispatchPointerdown = (target: HTMLElement): MouseEvent => {
    // jsdom has no PointerEvent constructor.
    const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true });

    target.dispatchEvent(event);

    return event;
  };

  describe('GIVEN: a toolbar with start/center/end items and a text-entry search field', () => {
    describe('WHEN: Enter or Space is pressed on a focused button item', () => {
      it('THEN: it leaves Enter and Space to the browser so native button activation works', async () => {
        await focusItem('item-a');

        expect(dispatchKeydown(element('item-a'), 'Enter').defaultPrevented).toBe(false);
        expect(dispatchKeydown(element('item-a'), ' ').defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(element('item-a'));
      });
    });

    describe('WHEN: pointerdown lands on the search text-entry field', () => {
      it('THEN: it does not preventDefault pointerdown on text-entry items (caret placement)', () => {
        expect(dispatchPointerdown(element('search')).defaultPrevented).toBe(false);
      });
    });

    describe('WHEN: pointerdown lands on a button item', () => {
      it('THEN: it leaves pointerdown on buttons to the browser — Aria only records the interaction', () => {
        // Aria 22.2+ no longer suppresses native mousedown focus. If it does again, revisit the
        // text-entry onClick patch.

        expect(dispatchPointerdown(element('item-a')).defaultPrevented).toBe(false);
      });
    });

    describe('WHEN: a button item is clicked', () => {
      it("THEN: it focuses the clicked widget from Aria's click handler", async () => {
        element('item-c').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        fixture.detectChanges();
        await fixture.whenStable();

        expect(document.activeElement).toBe(element('item-c'));
        expect(element('item-c').getAttribute('tabindex')).toBe('0');
      });
    });

    describe('WHEN: the search text-entry field is clicked after focusing a button', () => {
      it('THEN: it ignores clicks on text-entry items so the caret is never stolen', async () => {
        // If Aria handled the click it would re-focus the widget and steal the caret the user just
        // placed.
        await focusItem('item-a');

        element('search').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        fixture.detectChanges();
        await fixture.whenStable();

        expect(document.activeElement).toBe(element('item-a'));
        expect(element('item-a').getAttribute('tabindex')).toBe('0');
      });
    });

    describe('WHEN: the active item unmounts', () => {
      it('THEN: it moves the roving tab stop to the first visual item when the active item unmounts', async () => {
        // Aria never clears its active widget on unregister, so without the reset no item would
        // carry tabindex="0" and Tab would skip the toolbar.
        await focusItem('item-d');
        expect(element('item-d').getAttribute('tabindex')).toBe('0');

        fixture.componentInstance.showD.set(false);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(element('item-a').getAttribute('tabindex')).toBe('0');
      });
    });
  });
});
