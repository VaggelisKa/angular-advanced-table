import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { getHeaderActionsMenuButton, getOpenPinMenu, requireOpenMenu } from '../../test-helpers/table-dom.helper';
import { ReplacedColumnsHost } from '../../test-helpers/table-replaced-columns-host.helper';

describe('FEATURE: Header actions of replaced columns', () => {
  let fixture: ComponentFixture<ReplacedColumnsHost>;
  let host: ReplacedColumnsHost;

  const queryAll = (selector: string): HTMLElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector));

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ReplacedColumnsHost);
    host = fixture.componentInstance;
  });

  describe.each([
    { renderer: 'NatTable', grid: false },
    { renderer: 'NatGrid', grid: true }
  ])('GIVEN: a header with a focused control in $renderer', ({ grid }) => {
    describe.each([
      { control: 'the sort button', testId: 'nat-table-header-sort-id' },
      { control: 'an input that the app put in the header', testId: 'filter' }
    ])('WHEN: the app rebuilds its columns with other options and $control has focus', ({ testId }) => {
      it('THEN: the control keeps focus and the header follows the options', async () => {
        const menus = (): number => queryAll('[data-testid^="nat-table-header-actions-menu-"]').length;

        host.grid.set(grid);
        await fixture.whenStable();
        expect(menus()).toBe(2);

        const [control] = queryAll(`[data-testid="${testId}"]`);

        control.focus();
        host.pinning.set(false);
        await fixture.whenStable();

        expect(menus()).toBe(0);
        expect(queryAll(`[data-testid="${testId}"]`)[0]).toBe(control);
        expect(document.activeElement).toBe(control);
      });
    });

    describe('WHEN: the app rebuilds its columns while a column menu is open', () => {
      it('THEN: the menu stays open and keeps focus', async () => {
        host.grid.set(grid);
        await fixture.whenStable();
        getHeaderActionsMenuButton(fixture, 'id').click();
        await vi.waitFor(() => expect(requireOpenMenu().contains(document.activeElement)).toBe(true));

        const menu = requireOpenMenu();

        host.fill.set(true);
        await fixture.whenStable();

        expect(queryAll('.sort-button.is-fill')).toHaveLength(1);
        expect(getOpenPinMenu()).toBe(menu);
        expect(menu.contains(document.activeElement)).toBe(true);
      });
    });
  });
});
