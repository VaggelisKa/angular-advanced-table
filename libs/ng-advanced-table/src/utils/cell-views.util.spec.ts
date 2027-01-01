import type { ViewContainerRef } from '@angular/core';
import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { placeCells } from './cell-views.util';

type IdCell = { element: HTMLElement };

const createCells = (ids: string): Map<string, IdCell> =>
  new Map(
    [...ids].map((id) => {
      const element = document.createElement('td');

      element.id = id;

      return [id, { element }];
    })
  );

const pick = (cells: ReadonlyMap<string, IdCell>, ids: string): IdCell[] => [...ids].flatMap((id) => cells.get(id) ?? []);

const containerAt = (end: Node): ViewContainerRef => ({ element: { nativeElement: end } }) as unknown as ViewContainerRef;

/** The ids of the cells that `change` adds to the row or moves in it. */
const placedBy = (row: Element, change: () => void): string => {
  const observer = new MutationObserver(() => {});

  observer.observe(row, { childList: true });
  change();

  const records = observer.takeRecords();

  observer.disconnect();

  return records.flatMap(({ addedNodes }) => Array.from(addedNodes, (node) => (node as Element).id)).join('');
};

const idsIn = (row: Element): string => Array.from(row.children, ({ id }) => id).join('');

const arrangementsOf = (ids: string): string[] => [
  '',
  ...[...ids].flatMap((id) => arrangementsOf(ids.replace(id, '')).map((others) => id + others))
];

@Component({
  selector: 'test-cells',
  template: `
    <table>
      <tr data-testid="row">
        @for (id of ids(); track id) {
          <td [id]="id"></td>
        }
      </tr>
    </table>
  `
})
class Cells {
  /** An array, as `@for` moves the items of a string in another way. */
  public readonly ids = signal<string[]>([]);
}

describe('FEATURE: Placing cells', () => {
  describe.each([
    { to: 'bcda', moved: 'a', move: 'the first cell moves to the end' },
    { to: 'dabc', moved: 'd', move: 'the last cell moves to the start' },
    { to: 'dcab', moved: 'dc', move: 'the last two cells move to the start' },
    { to: 'bca', moved: 'a', move: 'a cell leaves and the first one moves' },
    { to: 'abcd', moved: '', move: 'nothing moves' }
  ])('GIVEN: a row of cells and one that is still playing its leave animation', ({ to, moved, move }) => {
    describe(`WHEN: ${move}`, () => {
      it('THEN: it moves only those cells, so a control in another cell keeps focus', () => {
        const row = document.createElement('tr');
        const end = document.createComment('');
        const cells = createCells('abcd');
        const elements = pick(cells, 'abcd').map(({ element }) => element);

        row.append(elements[0], document.createElement('td'), ...elements.slice(1), end);

        const placed = placedBy(row, () => placeCells(containerAt(end), pick(cells, 'abcd'), pick(cells, to), false));

        expect(
          Array.from(row.children, ({ id }) => id)
            .filter((id) => to.includes(id))
            .join('')
        ).toBe(to);
        expect(placed).toBe(moved);
        expect(row.lastChild).toBe(end);
      });
    });
  });

  describe('GIVEN: a row of text cells, where someone can have selected text', () => {
    describe('WHEN: its columns get any other order, or columns are added and removed', () => {
      it('THEN: the same cells move as with `@for`', () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(Cells);
        const drawn = (ids: string): void => {
          fixture.componentInstance.ids.set([...ids]);
          fixture.detectChanges();
        };

        drawn('abcde');

        const angularRow = (fixture.nativeElement as Element).querySelector('[data-testid="row"]') as Element;
        const different = arrangementsOf('abcdef').filter((to) => {
          const row = document.createElement('tr');
          const end = document.createComment('');
          const cells = createCells('abcdef');

          row.append(...pick(cells, 'abcde').map(({ element }) => element), end);
          drawn('abcde');

          const expected = placedBy(angularRow, () => drawn(to));
          const placed = placedBy(row, () => placeCells(containerAt(end), pick(cells, 'abcde'), pick(cells, to), false, true));

          for (const [id, { element }] of cells) if (!to.includes(id)) element.remove();

          return placed !== expected || idsIn(row) !== to || idsIn(angularRow) !== to;
        });

        expect(different).toStrictEqual([]);
      });
    });
  });
});
