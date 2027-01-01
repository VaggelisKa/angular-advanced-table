import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { mockClientRect, queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from './table-cell-template.directive';

type Item = { id: string; rank: number };

@Component({
  selector: 'test-moved-focus',
  imports: [NatGrid, NatList, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface [direction]="direction()" [state]="state()">
      @if (list()) {
        <nat-list [columns]="columns()" [data]="items()" accessibleName="Items" enableItemNavigation>
          <ng-template let-value natTableCell="note"
            ><input [attr.aria-label]="value" [value]="value" data-testid="note"
          /></ng-template>
        </nat-list>
      } @else {
        <nat-grid [columns]="columns()" [data]="items()" accessibleName="Items">
          <ng-template let-value natTableCell="note"
            ><input [attr.aria-label]="value" [value]="value" data-testid="note"
          /></ng-template>
        </nat-grid>
      }
    </nat-table-surface>
    <button data-testid="outside" type="button">Continue</button>
  `
})
class MovedFocusHost {
  public readonly list = signal(false);
  public readonly direction = signal<'ltr' | 'rtl'>('ltr');
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly items = signal<Item[]>([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 2 },
    { id: 'c', rank: 3 }
  ]);

  public readonly columns = signal<ColumnDef<Item>[]>([
    { accessorKey: 'id', header: 'Id' },
    { accessorKey: 'rank', header: 'Rank' }
  ]);
}

describe('FEATURE: Focus on moved grid cells', () => {
  let fixture: ComponentFixture<MovedFocusHost>;
  let host: MovedFocusHost;

  // Rows render in item order unless a test sorts them.
  const rowCell = (id: string): HTMLElement =>
    queryAll(fixture, `[data-testid="${host.list() ? 'nat-list-item-cell' : 'nat-table-cell-rank'}"]`)[
      host.items().findIndex((item) => item.id === id)
    ];

  const reverseRows = async (): Promise<void> => {
    host.items.update((items) => items.toReversed());
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MovedFocusHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe.each([
    { renderer: 'NatGrid', list: false },
    { renderer: 'NatList', list: true }
  ])('GIVEN: a focused cell in $renderer', ({ list }) => {
    beforeEach(async () => {
      host.list.set(list);
      await fixture.whenStable();
    });

    describe('WHEN: its row moves', () => {
      it.each(['a', 'c'])('THEN: focus stays on the cell of row %s through repeated moves', async (id) => {
        const cell = rowCell(id);

        cell.focus();

        for (let i = 0; i < 3; i++) {
          await reverseRows();
          expect(rowCell(id)).toBe(cell);
          expect(document.activeElement).toBe(cell);
        }
      });
    });

    describe('WHEN: sorting moves its row', () => {
      it('THEN: focus stays on the cell', async () => {
        const cell = rowCell('a');
        const cells = queryAll(fixture, `[data-testid="${cell.dataset['testid'] ?? ''}"]`);

        cell.focus();
        host.state.set({ sorting: [{ id: 'rank', desc: true }] });
        await fixture.whenStable();

        expect(queryAll(fixture, `[data-testid="${cell.dataset['testid'] ?? ''}"]`)).toStrictEqual(cells.toReversed());
        expect(document.activeElement).toBe(cell);
      });
    });

    describe('WHEN: its row is removed', () => {
      it('THEN: focus goes to the cell that takes its place', async () => {
        const next = rowCell('b');

        rowCell('a').focus();
        host.items.update((items) => items.slice(1));
        await fixture.whenStable();

        expect(rowCell('b')).toBe(next);
        await vi.waitFor(() => expect(document.activeElement).toBe(next));
      });
    });

    describe('WHEN: only the direction changes', () => {
      it('THEN: focus stays on the cell without leaving it', async () => {
        const cell = rowCell('b');
        const moved = vi.fn();

        cell.focus();
        cell.addEventListener('blur', moved);
        cell.addEventListener('focus', moved);
        host.direction.set('rtl');
        await fixture.whenStable();

        expect(cell.closest('table, ul')?.getAttribute('dir')).toBe('rtl');
        expect(document.activeElement).toBe(cell);
        expect(moved).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: rows move after focus left the cell', () => {
      it('THEN: it does not take focus back', async () => {
        const outside = queryRequired(fixture, '[data-testid="outside"]');

        rowCell('a').focus();
        rowCell('a').blur();
        await reverseRows();
        expect(document.activeElement).toBe(document.body);

        rowCell('a').focus();
        outside.focus();
        await reverseRows();
        expect(document.activeElement).toBe(outside);
      });
    });
  });

  describe('GIVEN: a focused input in a cell', () => {
    const focusNote = async (list: boolean): Promise<HTMLInputElement> => {
      host.list.set(list);
      host.columns.update((columns) => [...columns, { id: 'note', header: 'Note', accessorFn: ({ id }): string => `Note ${id}` }]);
      await fixture.whenStable();

      const input = queryRequired<HTMLInputElement>(fixture, '[data-testid="note"]');

      input.focus();
      input.setSelectionRange(1, 3);

      return input;
    };

    const expectKept = (input: HTMLInputElement): void => {
      expect(document.activeElement).toBe(input);
      expect([input.selectionStart, input.selectionEnd]).toStrictEqual([1, 3]);
    };

    describe.each([
      { renderer: 'NatGrid', list: false },
      { renderer: 'NatList', list: true }
    ])('WHEN: its row moves in $renderer', ({ list }) => {
      it('THEN: the input keeps focus and its selection', async () => {
        const input = await focusNote(list);

        for (const position of [2, 0]) {
          await reverseRows();
          expect(queryAll(fixture, '[data-testid="note"]')[position]).toBe(input);
          expectKept(input);
        }
      });
    });

    describe('WHEN: its NatGrid column moves', () => {
      it('THEN: the input keeps focus and its selection', async () => {
        const input = await focusNote(false);
        const cell = queryRequired(fixture, '[data-testid="nat-table-cell-note"]');

        host.state.set({ columnOrder: ['note', 'id', 'rank'] });
        await fixture.whenStable();

        expect(cell.previousElementSibling).toBeNull();
        expectKept(input);
      });
    });
  });

  describe('GIVEN: a focused cell in a reorderable NatGrid column', () => {
    describe.each(['nat-table-header-id', 'nat-table-cell-id'])('WHEN: the column of %s moves', (testId) => {
      it('THEN: focus stays on the same cell', async () => {
        const cell = queryRequired(fixture, `[data-testid="${testId}"]`);

        cell.focus();

        for (const columnOrder of [
          ['rank', 'id'],
          ['id', 'rank']
        ]) {
          host.state.set({ columnOrder });
          await fixture.whenStable();
          expect(queryRequired(fixture, `[data-testid="${testId}"]`)).toBe(cell);
          expect(document.activeElement).toBe(cell);
        }
      });
    });

    describe('WHEN: its column is pinned', () => {
      it('THEN: focus stays on the same cell', async () => {
        const cell = rowCell('b');

        cell.focus();
        host.state.set({ columnPinning: { start: ['rank'], end: [] } });
        await fixture.whenStable();

        expect(cell.previousElementSibling).toBeNull();
        expect(document.activeElement).toBe(cell);
      });
    });

    describe('WHEN: the cell is scrolled out of view and moves because another column is pinned', () => {
      it('THEN: the cell keeps focus and the grid does not scroll', async () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-region"]');
        const cell = queryRequired(fixture, '[data-testid="nat-table-cell-id"]');

        cell.focus();
        mockClientRect(region, { left: 0, width: 400 });
        mockClientRect(cell, { left: -300, width: 100 });
        region.scrollLeft = 300;

        const refocused = vi.fn();

        cell.addEventListener('focusin', refocused);
        host.state.set({ columnPinning: { start: ['rank'], end: [] } });
        await fixture.whenStable();

        expect(refocused).toHaveBeenCalledOnce();
        expect(document.activeElement).toBe(cell);
        expect(region.scrollLeft).toBe(300);
      });
    });

    describe('WHEN: its own column is unpinned to a place out of view', () => {
      it('THEN: the grid scrolls to the cell', async () => {
        const region = queryRequired(fixture, '[data-testid="nat-table-region"]');
        const cell = rowCell('b');

        host.state.set({ columnPinning: { start: ['rank'], end: [] } });
        await fixture.whenStable();
        cell.focus();
        mockClientRect(region, { left: 0, width: 400 });
        mockClientRect(cell, { left: 500, width: 100 });
        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();

        expect(document.activeElement).toBe(cell);
        // The center of the cell (550) goes to the center of the region (200).
        expect(region.scrollLeft).toBe(350);
      });
    });
  });
});
