import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatToolbarItem } from '../../ui/toolbar-item/toolbar-item.directive';
import { NatTableToolbar } from './table-toolbar';

@Component({
  selector: 'nat-aria-integration-host',
  imports: [NatTableToolbar, NatToolbarItem],
  template: `
    <nat-table-toolbar>
      <button data-testid="item-a" natToolbarItem natToolbarItemPosition="start" type="button">A</button>
      <button data-testid="item-b" natToolbarItem natToolbarItemPosition="center" type="button">B</button>
      <button data-testid="item-c" natToolbarItem type="button">C</button>
      @if (showD()) {
        <button data-testid="item-d" natToolbarItem type="button">D</button>
      }
      <input aria-label="Filter" data-testid="search" natToolbarItem natToolbarItemPosition="start" type="search" />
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

  const element = (testId: string): HTMLElement => {
    return (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`) as HTMLElement;
  };

  const focusItem = async (testId: string): Promise<void> => {
    element(testId).focus();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  describe('GIVEN: a toolbar with buttons and a search field', () => {
    describe('WHEN: a button item is clicked', () => {
      it('THEN: the clicked button becomes the roving tab stop', async () => {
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
