import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, HeaderContext } from 'ng-advanced-table';

import { getHeaderActionsMenuButton, getOpenPinMenu, requireOpenMenu } from '../../test-helpers/table-dom.helper';
import { ReplacedColumnsHost } from '../../test-helpers/table-replaced-columns-host.helper';
import { withNatTableHeaderActions } from './with-table-header-actions';

const sortButtonId = 'nat-table-header-sort-id';

describe('FEATURE: Header actions of replaced columns', () => {
  let fixture: ComponentFixture<ReplacedColumnsHost>;
  let host: ReplacedColumnsHost;

  const queryAll = (testId: string): HTMLElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(`[data-testid^="${testId}"]`));

  const focusFirst = (testId: string): HTMLElement => {
    const [control] = queryAll(testId);

    control.focus();

    return control;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ReplacedColumnsHost);
    host = fixture.componentInstance;
  });

  describe.each(['NatTable', 'NatGrid', 'NatList'] as const)('GIVEN: wrapped columns in %s', (renderer) => {
    beforeEach(async () => {
      host.renderer.set(renderer);
      await fixture.whenStable();
    });

    describe('WHEN: the app rebuilds them with another title and other options while a sort button has focus', () => {
      it('THEN: the button keeps focus and follows the title and the options', async () => {
        const button = focusFirst(sortButtonId);

        expect(queryAll('nat-table-header-actions-menu-id')).toHaveLength(1);

        host.title.set('Code');
        host.options.set({ enableColumnPinActions: false, sortButtonFill: true, sortIndicator: '*' });
        await fixture.whenStable();

        expect(document.activeElement).toBe(button);
        expect(button.isConnected).toBe(true);
        expect(button.textContent).toMatch(/^\s*Code\s*\*\s*$/);
        expect(button.getAttribute('aria-label')).toContain('Code');
        expect(button.classList).toContain('is-fill');
        expect(queryAll('nat-table-header-actions-menu-')).toHaveLength(0);
      });
    });

    describe('WHEN: the app rebuilds them while a column menu is open', () => {
      it('THEN: the menu stays open and keeps focus', async () => {
        getHeaderActionsMenuButton(fixture, 'id').click();
        await vi.waitFor(() => expect(requireOpenMenu().contains(document.activeElement)).toBe(true));

        const menu = requireOpenMenu();

        host.title.set('Code');
        await fixture.whenStable();

        expect(getOpenPinMenu()).toBe(menu);
        expect(menu.contains(document.activeElement)).toBe(true);
      });
    });
  });

  // NatList shows `meta.label` instead of a custom header.
  describe.each(['NatTable', 'NatGrid'] as const)('GIVEN: a wrapped column with a custom header in %s', (renderer) => {
    beforeEach(async () => {
      host.renderer.set(renderer);
      await fixture.whenStable();
    });

    describe('WHEN: the app rebuilds its columns with the same header function', () => {
      it('THEN: a control in that header keeps focus', async () => {
        const input = focusFirst('filter');

        host.title.set('Code');
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
      });
    });

    describe('WHEN: the app rebuilds its columns with a new header function', () => {
      it('THEN: that header starts with a new component', async () => {
        const [input] = queryAll('filter');

        host.sharedFunctions.set(false);
        await fixture.whenStable();

        expect(input.isConnected).toBe(false);
        expect(queryAll('filter')).toHaveLength(1);
      });
    });
  });

  describe.each(['NatTable', 'NatGrid', 'NatList'] as const)('GIVEN: a cell with a focused control in %s', (renderer) => {
    describe('WHEN: the app rebuilds the columns with the same cell function', () => {
      it('THEN: the control keeps focus', async () => {
        host.renderer.set(renderer);
        await fixture.whenStable();

        const input = focusFirst('editor');

        host.title.set('Code');
        await fixture.whenStable();

        expect(document.activeElement).toBe(input);
      });
    });
  });

  describe('GIVEN: a wrapped column', () => {
    type Item = { id: string };

    const wrap = (column: ColumnDef<Item, unknown>): ColumnDef<Item, unknown> => withNatTableHeaderActions([column])[0];
    const contentOf = (columnDef: ColumnDef<Item, unknown>): unknown => {
      const context = { column: { id: 'id', columnDef }, table: { options: {} } } as unknown as HeaderContext<Item, unknown>;
      const rendered = (columnDef.header as (props: typeof context) => { inputs: { content: unknown } })(context);

      return rendered.inputs.content;
    };

    describe('WHEN: it is wrapped again', () => {
      it('THEN: it shows its first header, or the one that the app has set since', () => {
        const wrapped = wrap({ accessorKey: 'id', header: 'Id' });

        expect(contentOf(wrap(wrapped))).toBe('Id');
        expect(contentOf(wrap({ ...wrapped, header: 'Code' }))).toBe('Code');
      });
    });

    describe('WHEN: the app clones it by its string keys', () => {
      it('THEN: the clone shows the same header', () => {
        const clone = Object.fromEntries(Object.entries(wrap({ accessorKey: 'id', header: 'Identifier' })));

        expect(contentOf(clone as ColumnDef<Item, unknown>)).toBe('Identifier');
      });
    });
  });
});
