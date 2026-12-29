import type { WritableSignal } from '@angular/core';
import { Component, Directive, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NAT_TABLE_ROW_WINDOW_HOST } from '../common/row-window-host.type';
import type { NatTableColumnWindowHost, NatTableRowWindowHost } from '../common/row-window-host.type';
import type { ColumnDef } from '../common/table-features.type';
import { NatTableService } from '../domain-logic/table.service';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { NatGrid } from './table';

type Item = { readonly id: string };

const rowId = ({ id }: Item): string => id;

/** The places of the columns that are drawn. */
const drawn = signal<readonly number[]>([]);

@Directive({ selector: 'nat-grid[testColumnGaps]' })
class TestColumnGaps {
  public constructor() {
    (inject(NAT_TABLE_ROW_WINDOW_HOST) as NatTableColumnWindowHost & NatTableRowWindowHost).columnWindow.set((fields) => {
      const places = drawn();

      return fields.flatMap((field, index) => {
        if (places.includes(index)) return field;

        if (index > 0 && !places.includes(index - 1)) return [];

        const next = places.find((place) => place > index) ?? fields.length;

        return { ...field, id: `gap:${index}`, custom: true, direct: false, text: undefined, state: {}, span: next - index };
      });
    });
  }
}

@Component({
  selector: 'test-gaps-host',
  imports: [NatGrid, TestColumnGaps],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows()" [getRowId]="rowId" accessibleName="Items" testColumnGaps />`
})
class GapsHost {
  public readonly rows: WritableSignal<Item[]> = signal([{ id: 'a' }, { id: 'b' }, { id: 'c' }]);
  protected readonly rowId = rowId;
  protected readonly columns: ColumnDef<Item>[] = Array.from({ length: 6 }, (_, index) => ({
    id: `c${index}`,
    header: `Column ${index}`,
    accessorFn: ({ id }) => `${id}${index}`,
    // One column whose content is more than text.
    ...(index === 2 && { cell: (info) => `<b>${info.getValue<string>()}</b>` })
  }));
}

describe('FEATURE: Gaps in the rows of a grid', () => {
  let fixture: ComponentFixture<GapsHost>;

  const row = (id: string): HTMLTableRowElement =>
    queryRequired<HTMLTableRowElement>(fixture, `[data-testid="nat-table-row"][data-row-id="${id}"]`);
  const describeRow = (id: string): string =>
    [...row(id).cells].map(({ dataset, colSpan }) => dataset['columnId'] ?? `gap of ${colSpan}`).join(', ');
  const focusCell = (id: string, column: number): HTMLElement => {
    const cell = queryRequired(fixture, `[data-row-id="${id}"] [data-testid="nat-table-cell-c${column}"]`);

    cell.focus();

    return cell;
  };
  const press = (key: string): string | undefined => {
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

    return (document.activeElement as HTMLElement).dataset['columnId'];
  };

  beforeEach(async () => {
    drawn.set([0, 1, 4]);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(GapsHost);
    await fixture.whenStable();
  });

  describe('GIVEN: a feature that leaves out some columns', () => {
    describe('WHEN: the rows are drawn', () => {
      it('THEN: a cell that spans the columns takes their place', () => {
        expect(describeRow('a')).toBe('c0, c1, gap of 2, c4, gap of 1');
      });
    });

    describe('WHEN: it leaves out others', () => {
      it('THEN: cells that stay keep their elements', async () => {
        const first = row('b').cells[0];

        drawn.set([0, 2, 3]);
        await fixture.whenStable();

        expect(describeRow('b')).toBe('c0, gap of 1, c2, c3, gap of 2');
        expect(row('b').cells[0]).toBe(first);
      });
    });

    describe('WHEN: a row arrives', () => {
      it('THEN: it has the same gaps', async () => {
        fixture.componentInstance.rows.update((rows) => [{ id: 'new' }, ...rows]);
        await fixture.whenStable();

        expect(describeRow('new')).toBe(describeRow('a'));
      });
    });
  });

  describe('GIVEN: a focused cell beside a gap', () => {
    describe('WHEN: the reader presses an arrow key towards it', () => {
      it('THEN: focus stays', () => {
        focusCell('a', 1);

        expect(press('ArrowRight')).toBe('c1');

        focusCell('a', 4);

        expect(press('ArrowLeft')).toBe('c4');
      });
    });

    describe('WHEN: the reader goes down', () => {
      it('THEN: a gap counts as many columns as it spans', () => {
        focusCell('a', 4);

        expect(press('ArrowDown')).toBe('c4');
        expect(document.activeElement?.closest('tr')).toBe(row('b'));
      });
    });

    describe('WHEN: its column gives way to a gap, as does the last one', () => {
      it('THEN: the first cell of the row gets focus', async () => {
        focusCell('b', 4);
        drawn.set([0, 1]);
        await fixture.whenStable();

        expect(document.activeElement).toBe(row('b').cells[0]);
      });
    });
  });
});
