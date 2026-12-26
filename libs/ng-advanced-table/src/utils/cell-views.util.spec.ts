import type { ViewContainerRef, ViewRef } from '@angular/core';

import { matchCells, placeView } from './cell-views.util';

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

describe('FEATURE: Placing cell views', () => {
  describe.each([
    { to: 'bcda', blurred: ['a'], move: 'the first cell moves to the end' },
    { to: 'dabc', blurred: ['d'], move: 'the last cell moves to the start' },
    { to: 'abcd', blurred: [], move: 'nothing moves' }
  ])('GIVEN: four mounted cells', ({ to, blurred, move }) => {
    describe(`WHEN: ${move}`, () => {
      it('THEN: it detaches only that cell, so a control in another cell keeps focus', () => {
        const mounted = [...'abcd'];
        const detached: string[] = [];
        const container = {
          get: (index: number) => mounted[index] ?? null,
          detach: (index: number) => detached.push(...mounted.splice(index, 1)),
          insert: (view: string, index: number) => {
            const from = mounted.indexOf(view);

            if (from >= 0) detached.push(...mounted.splice(from, 1));

            mounted.splice(index, 0, view);
          }
        } as unknown as ViewContainerRef;

        const moved = [...to].filter((view, index) => placeView(container, view as unknown as ViewRef, index));

        expect(mounted.join('')).toBe(to);
        expect(detached).toStrictEqual(blurred);
        expect(moved).toStrictEqual(blurred);
      });
    });
  });
});
