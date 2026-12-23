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
        [subHeaderLayout]="layout()"
        accessibleName="Items"
        enableRowSelection>
        @if (edit()) {
          <ng-template let-position="rowIndex" let-value natTableCell="rank">
            <input [attr.aria-label]="position" [value]="value" data-testid="rank-editor" />
          </ng-template>
        }
      </nat-table>
    </nat-table-surface>
    <button data-testid="outside" type="button">Continue</button>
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

  public readonly layout = signal<'cells' | 'colspan'>('colspan');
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

  const rules = (): CSSStyleRule[] =>
    Array.from(document.styleSheets).flatMap((sheet) =>
      Array.from(sheet.cssRules).filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    );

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

  describe('GIVEN: immutable rows with a changing set of keys', () => {
    describe('WHEN: one row is inserted, one removed and surviving keys move repeatedly', () => {
      it('THEN: it only reads new records and never rebuilds surviving rows or cells', async () => {
        host.immutable.set(true);
        await fixture.whenStable();

        const sample = host.renderer().table.getRowModel().rows[0];
        const read = vi.spyOn(Object.getPrototypeOf(sample) as Row<Item>, 'getValue');

        for (let i = 0; i < 12; i++) {
          const [first, second] = rows();
          const [id, rank, otherId, otherRank] = cells();

          read.mockClear();
          host.items.update(([a, b]) => [b, { id: `new-${i}`, rank: i }, a]);
          await fixture.whenStable();

          expect(read).toHaveBeenCalledTimes(2);
          expect(rows()[0]).toBe(second);
          expect(rows()[2]).toBe(first);
          const moved = cells();

          expect(moved[0]).toBe(otherId);
          expect(moved[1]).toBe(otherRank);
          expect(moved[2].textContent).toBe(`new-${i}`);
          expect(moved[3].textContent).toBe(String(i));
          expect(moved[4]).toBe(id);
          expect(moved[5]).toBe(rank);
        }
      });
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
        const restoreFocus = vi.spyOn(editor, 'focus');

        // Match every focus rule without relying on jsdom's focus-visible heuristics.
        const eligible = rules()
          .filter((rule) => rule.selectorText.includes(':has(:focus-visible)') && rule.style.overflow === 'visible')
          .map((rule) => rule.selectorText.replaceAll(':has(:focus-visible)', ''))
          .join(', ');
        const [header, field] = cells();

        expect(header.matches(eligible)).toBe(false);
        expect(field.matches(eligible)).toBe(true);
        expect(eligible).toContain('.data-cell-content');
        editor.value = 'draft';
        editor.setSelectionRange(1, 4);

        for (const index of [0, 1, 0, 1]) {
          host.items.update(([a, b, c]) => [{ ...b }, { ...a }, { ...c }]);
          await fixture.whenStable();

          expect(rows()[index]).toBe(row);
          expect(row.dataset['selected']).toBe('true');
          expect(editors()[index]).toBe(editor);
          expect(editor.getAttribute('aria-label')).toBe(String(index));
          expect(editor.value).toBe('draft');
          expect(document.activeElement === editor).toBe(true);
          expect([editor.selectionStart, editor.selectionEnd]).toStrictEqual([1, 4]);
        }

        expect(restoreFocus).toHaveBeenCalled();
        expect(restoreFocus.mock.calls.every(([options]) => options?.preventScroll === true)).toBe(true);
      });

      it('THEN: it restores a scroll offset lost on detach before returning focus to the editor', async () => {
        host.edit.set(true);
        host.immutable.set(immutable);
        await fixture.whenStable();

        const [region] = queryAll(fixture, '[data-testid="nat-table-static-region"]');
        const [, editor] = editors();
        const scrollTo = vi.fn();

        // Simulate WebKit losing the old offsets between the row move and the next render.
        const top = vi.spyOn(region, 'scrollTop', 'get').mockReturnValue(0);
        const left = vi.spyOn(region, 'scrollLeft', 'get').mockReturnValue(0);

        Object.defineProperty(region, 'scrollTo', { value: scrollTo });
        editor.focus();
        const restoreFocus = vi.spyOn(editor, 'focus');

        for (let i = 0; i < 2; i++) {
          top.mockReturnValueOnce(52);
          left.mockReturnValueOnce(18);
          host.items.update(([a, b, c]) => [{ ...b }, { ...a }, { ...c }]);
          await fixture.whenStable();
        }

        expect(scrollTo).toHaveBeenCalledWith({ left: 18, top: 52, behavior: 'instant' });
        expect(scrollTo).toHaveBeenCalledBefore(restoreFocus);
        expect(document.activeElement === editor).toBe(true);

        scrollTo.mockClear();
        host.items.update(([a, b, c]) => [b, a, c]);
        await fixture.whenStable();
        expect(scrollTo).not.toHaveBeenCalled();
      });

      it('THEN: it leaves focus alone after blur, external focus or removal of the active row', async () => {
        host.edit.set(true);
        host.immutable.set(immutable);
        await fixture.whenStable();

        const [outside] = queryAll(fixture, '[data-testid="outside"]');
        const [editor] = editors();
        const [body] = queryAll(fixture, '[data-testid="nat-table-static-body"]');

        expect(getComputedStyle(body).overflowAnchor).toBe('none');
        editor.focus();
        editor.blur();
        host.items.update((items) => items.toReversed());
        await fixture.whenStable();
        expect(document.activeElement === document.body).toBe(true);

        outside.focus();
        host.items.update((items) => items.toReversed());
        await fixture.whenStable();
        expect(document.activeElement === outside).toBe(true);

        editor.focus();
        const focus = vi.spyOn(editor, 'focus');

        host.items.update((items) => items.slice(1));
        await fixture.whenStable();
        expect(focus).not.toHaveBeenCalled();
        expect(editor.isConnected).toBe(false);
        expect(document.activeElement === document.body).toBe(true);
      });
    });
  });

  describe('GIVEN: a divider before the next group', () => {
    describe.each([
      { immutable: false, layout: 'colspan' },
      { immutable: true, layout: 'cells' }
    ] as const)('WHEN: groups change repeatedly with $layout headers and immutableRows=$immutable', ({ immutable, layout }) => {
      it('THEN: it marks only adjacent boundaries without a sibling-dependent style rule', async () => {
        host.layout.set(layout);
        host.immutable.set(immutable);
        host.group.set('rank');
        await fixture.whenStable();

        const last = rules().find((rule) => rule.cssText.includes('--nat-table-last-row-border-width'));
        const divider = rules().find((rule) => rule.cssText.includes('--nat-table-group-last-row-border-width'));

        assert.isDefined(last);
        expect(last.selectorText).not.toContain(':last-child');
        assert.isDefined(divider);
        expect(divider.selectorText).not.toMatch(/:has\(\s*\+/);
        const marked = (): string[] =>
          cells()
            .filter((cell) => cell.matches(divider.selectorText))
            .map((cell) => cell.textContent.trim());

        const [a, b, c] = host.items();

        for (let i = 0; i < 3; i++) {
          host.items.set([a, b, c]);
          host.group.set('rank');
          await fixture.whenStable();
          expect(marked()).toStrictEqual(['b', '1']);

          host.items.set([c, b, a]);
          await fixture.whenStable();
          expect(marked()).toStrictEqual(['a', '1']);

          host.items.set([a, { ...b, rank: 2 }, c]);
          await fixture.whenStable();
          expect(marked()).toStrictEqual(['a', '1']);

          host.items.set([b, c]);
          await fixture.whenStable();
          expect(marked()).toStrictEqual(['b', '1']);

          host.group.set(undefined);
          host.items.set([c, b]);
          await fixture.whenStable();
          expect(marked()).toStrictEqual([]);
          expect(
            cells()
              .filter((cell) => cell.matches(last.selectorText))
              .map((cell) => cell.textContent)
          ).toStrictEqual(['b', '1']);
        }
      });
    });
  });
});
