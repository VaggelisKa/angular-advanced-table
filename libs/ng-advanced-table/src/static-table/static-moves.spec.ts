import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, Row } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { NatTable } from './static-table';

type Item = { id: string; rank: number; [field: string]: string | number };

const columns = (count: number): ColumnDef<Item>[] =>
  ['id', 'rank', ...Array.from({ length: count - 2 }, (_, index) => `v${index}`)].map((accessorKey) => ({
    accessorKey,
    header: accessorKey,
    size: 120,
    meta: { rowHeader: accessorKey === 'id' }
  }));

@Component({
  selector: 'test-static-moves',
  imports: [NatTable, TestTableSurface, NatTableCellTemplate],
  template: `
    <nat-table-surface [state]="state()" columnSizingMode="fixed">
      <nat-table
        [columns]="fields()"
        [data]="items()"
        [immutableRows]="immutable()"
        [subHeaderColumn]="group()"
        accessibleName="Items"
        enableRowSelection>
        @if (edit()) {
          <ng-template let-position="rowIndex" let-value natTableCell="rank">
            <input [attr.aria-label]="position" [value]="value" data-testid="rank-editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
  `
})
class MoveHost {
  public readonly renderer = viewChild.required<NatTable<Item>>(NatTable);
  public readonly state = signal<Partial<NatTableUserState>>({});
  public readonly fields = signal(columns(2));
  public readonly items = signal<Item[]>([
    { id: 'a', rank: 1 },
    { id: 'b', rank: 1 },
    { id: 'c', rank: 2 }
  ]);

  public readonly group = signal<string | undefined>(undefined);
  public readonly edit = signal(false);
  public readonly immutable = signal(false);
}

describe('FEATURE: Moving static table rows', () => {
  let fixture: ComponentFixture<MoveHost>;
  let host: MoveHost;

  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const cells = (): HTMLElement[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]');
  const editors = (): HTMLInputElement[] => queryAll(fixture, '[data-testid="rank-editor"]');

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MoveHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a full body of keyed plain rows', () => {
    describe.each([
      { height: 500, width: 12, immutable: true },
      { height: 1000, width: 8, immutable: false }
    ])('WHEN: reversing $height × $width with immutableRows=$immutable', ({ height, width, immutable }) => {
      // Only count work. Allow time for jsdom to mount and move up to 8,000 cells on CI.
      it(
        'THEN: it reuses every row and cell and checks only live values on reversal and the next edit',
        { timeout: 30_000 },
        async () => {
          const keys = Array.from({ length: width - 2 }, (_, i) => `v${i}`);

          host.fields.set(columns(width));
          host.immutable.set(immutable);
          host.items.set(
            Array.from({ length: height }, (_, i) => ({
              id: `item-${i}`,
              rank: i,
              ...Object.fromEntries(keys.map((key) => [key, `${key}-${i}`]))
            }))
          );
          await fixture.whenStable();

          const originalRows = rows();
          const originalCells = cells();
          const sample = host.renderer().table.getRowModel().rows[0];
          const read = vi.spyOn(Object.getPrototypeOf(sample) as Row<Item>, 'getValue');

          host.items.update((items) => items.toReversed());
          await fixture.whenStable();

          expect(read).toHaveBeenCalledTimes(immutable ? 0 : height * width);
          const moved = rows();
          const fields = ['id', 'rank', ...keys];
          const movedCells = cells();

          expect(moved).toHaveLength(height);
          expect(moved.every((row, i) => row === originalRows[height - 1 - i] && row.dataset['rowId'] === host.items()[i].id)).toBe(
            true
          );
          expect(movedCells).toHaveLength(height * width);
          expect(
            movedCells.every((cell, i) => cell === originalCells[(height - 1 - Math.floor(i / width)) * width + (i % width)])
          ).toBe(true);
          expect(movedCells.every((cell, i) => cell.parentElement === moved[Math.floor(i / width)])).toBe(true);
          expect(movedCells.every((cell, i) => cell.dataset['columnId'] === fields[i % width])).toBe(true);
          expect(
            movedCells.every((cell, i) => cell.textContent === String(host.items()[Math.floor(i / width)][fields[i % width]]))
          ).toBe(true);
          expect(
            movedCells.every((cell, i) =>
              i % width === 0 ? cell.tagName === 'TH' && cell.getAttribute('scope') === 'row' : cell.tagName === 'TD'
            )
          ).toBe(true);

          read.mockClear();
          host.items.update((items) => items.with(0, { ...items[0], rank: -1 }));
          await fixture.whenStable();
          expect(read).toHaveBeenCalledTimes(immutable ? width : height * width);
          expect(movedCells[1].textContent).toBe('-1');
        }
      );
    });
  });

  describe('GIVEN: a focused editor and a selected record', () => {
    describe.each([false, true])('WHEN: equal copies swap places under tied sorting with immutableRows=%s', (immutable) => {
      it('THEN: it moves the original editor with focus, selection, draft and updated position', async () => {
        host.edit.set(true);
        host.immutable.set(immutable);
        host.state.set({ sorting: [{ id: 'rank', desc: false }], rowSelection: { b: true } });
        await fixture.whenStable();

        const [, row] = rows();
        const [, editor] = editors();

        editor.focus();
        editor.value = 'draft';
        editor.setSelectionRange(1, 4);
        host.items.update(([a, b, c]) => [{ ...b }, { ...a }, { ...c }]);
        await fixture.whenStable();

        expect(rows()[0]).toBe(row);
        expect(row.dataset['selected']).toBe('true');
        expect(editors()[0]).toBe(editor);
        expect(editor.getAttribute('aria-label')).toBe('0');
        expect(editor.value).toBe('draft');
        expect(document.activeElement === editor).toBe(true);
        expect([editor.selectionStart, editor.selectionEnd]).toStrictEqual([1, 4]);
      });
    });
  });

  describe('GIVEN: a divider before the next group', () => {
    describe('WHEN: rows move within groups and grouping is removed', () => {
      it('THEN: it marks only adjacent boundaries without a sibling-dependent style rule', async () => {
        host.group.set('rank');
        await fixture.whenStable();

        const styles = Array.from(document.styleSheets).flatMap((sheet) =>
          Array.from(sheet.cssRules).filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
        );
        const divider = styles.find((rule) => rule.cssText.includes('--nat-table-group-last-row-border-width'));

        assert.isDefined(divider);
        expect(divider.selectorText).not.toMatch(/:has\(\s*\+/);
        const marked = (): string[] =>
          cells()
            .filter((cell) => cell.matches(divider.selectorText))
            .map((cell) => cell.textContent.trim());

        expect(marked()).toStrictEqual(['b', '1']);

        host.items.update((items) => items.toReversed());
        await fixture.whenStable();
        expect(marked()).toStrictEqual(['a', '1']);

        host.group.set(undefined);
        await fixture.whenStable();
        expect(marked()).toStrictEqual([]);
      });
    });
  });
});
