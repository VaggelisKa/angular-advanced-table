import type { ViewContainerRef } from '@angular/core';

import { placeCells } from './cell-views.util';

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
        const createCell = (id: string): { element: HTMLElement } => {
          const element = document.createElement('td');

          element.id = id;

          return { element };
        };
        const cells = new Map([...'abcd'].map((id) => [id, createCell(id)]));
        const pick = (ids: string): { element: HTMLElement }[] => [...ids].flatMap((id) => cells.get(id) ?? []);
        const elements = pick('abcd').map(({ element }) => element);
        const container = { element: { nativeElement: end } } as unknown as ViewContainerRef;

        row.append(elements[0], document.createElement('td'), ...elements.slice(1), end);

        const observer = new MutationObserver(() => {});

        observer.observe(row, { childList: true });
        placeCells(container, pick('abcd'), pick(to), false);

        const added = observer.takeRecords().flatMap(({ addedNodes }) => Array.from(addedNodes, (node) => (node as HTMLElement).id));

        observer.disconnect();
        expect(
          Array.from(row.children, ({ id }) => id)
            .filter((id) => to.includes(id))
            .join('')
        ).toBe(to);
        expect(added.join('')).toBe(moved);
        expect(row.lastChild).toBe(end);
      });
    });
  });
});
