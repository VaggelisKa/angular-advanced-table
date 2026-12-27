import type { EmbeddedViewRef, ViewContainerRef } from '@angular/core';

import { matchCells, placeCells } from './cell-views.util';

type Field = { readonly id: string; readonly state: { readonly rowHeader: boolean } };

const field = (id: string, rowHeader = false): Field => ({ id, state: { rowHeader } });
const create = (item: Field): { field: Field } => ({ field: item });

describe('FEATURE: Matching cells to columns', () => {
  describe('GIVEN: cells for the columns a, b and c', () => {
    const cells = [field('a', true), field('b'), field('c')].map(create);

    describe('WHEN: the columns move, one leaves and one is new', () => {
      it('THEN: it keeps the remaining cells and reports the one that is left', () => {
        const { cells: matched, unused } = matchCells([field('c'), field('d'), field('a', true)], cells, create);

        expect(matched[0]).toBe(cells[2]);
        expect(matched[1].field.id).toBe('d');
        expect(matched[2]).toBe(cells[0]);
        expect([...unused]).toStrictEqual([cells[1]]);
      });
    });

    describe('WHEN: a column stops being the row header', () => {
      it('THEN: it needs a new cell, because the element changes', () => {
        const { cells: matched, unused } = matchCells([field('a'), field('b')], cells, create);

        expect(matched[0]).not.toBe(cells[0]);
        expect(matched[1]).toBe(cells[1]);
        expect([...unused]).toStrictEqual([cells[0], cells[2]]);
      });
    });

    describe('WHEN: two columns share an id', () => {
      it('THEN: it uses each cell once', () => {
        const { cells: matched } = matchCells([field('b'), field('b')], cells, create);

        expect(matched[0]).toBe(cells[1]);
        expect(matched[1]).not.toBe(cells[1]);
      });
    });
  });
});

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
        const createCell = (id: string): { view: EmbeddedViewRef<unknown> } => {
          const element = document.createElement('td');

          element.id = id;

          return { view: { rootNodes: [element] } as unknown as EmbeddedViewRef<unknown> };
        };
        const cells = new Map([...'abcd'].map((id) => [id, createCell(id)]));
        const pick = (ids: string): { view: EmbeddedViewRef<unknown> }[] => [...ids].flatMap((id) => cells.get(id) ?? []);
        const elements = pick('abcd').map(({ view }) => view.rootNodes[0] as HTMLElement);
        const container = { element: { nativeElement: end }, injector: { get: () => 'browser' } } as unknown as ViewContainerRef;

        row.append(elements[0], document.createElement('td'), ...elements.slice(1), end);

        const observer = new MutationObserver(() => {});

        observer.observe(row, { childList: true });
        placeCells(container, pick('abcd'), pick(to));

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
