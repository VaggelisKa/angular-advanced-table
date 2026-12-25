import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatList } from '../list/list';
import { NatGrid } from '../table/table';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';

type Item = { id: string; rank: number };

@Component({
  selector: 'test-moved-focus',
  imports: [NatGrid, NatList, TestTableSurface],
  template: `
    <nat-table-surface [state]="state()">
      @if (list()) {
        <nat-list [columns]="columns" [data]="items()" accessibleName="Items" enableItemNavigation />
      } @else {
        <nat-grid [columns]="columns" [data]="items()" accessibleName="Items" />
      }
    </nat-table-surface>
    <button data-testid="outside" type="button">Continue</button>
  `
})
class MovedFocusHost {
  public readonly list = signal(false);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly items = signal<Item[]>([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 2 },
    { id: 'c', rank: 3 }
  ]);

  public readonly columns: ColumnDef<Item>[] = [
    { accessorKey: 'id', header: 'Id' },
    { accessorKey: 'rank', header: 'Rank' }
  ];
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
  });
});
