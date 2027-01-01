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

/** Lets a row of the cells `from` change to `to`. Another cell in it is still playing its leave animation. */
const change = (from: string, to: string): { shown: string; moved: string; endsWithAnchor: boolean } => {
  const row = document.createElement('tr');
  const end = document.createComment('');
  const cells = createCells('abcdef');
  const [first, ...others] = pick(cells, from).map(({ element }) => element);

  row.append(first, document.createElement('td'), ...others, end);

  const observer = new MutationObserver(() => {});

  observer.observe(row, { childList: true });
  placeCells(end, pick(cells, from), pick(cells, to));

  const moved = observer.takeRecords().flatMap(({ addedNodes }) => Array.from(addedNodes, (node) => (node as Element).id));

  observer.disconnect();

  return {
    shown: Array.from(row.children, ({ id }) => id)
      .filter((id) => to.includes(id))
      .join(''),
    moved: moved.join(''),
    endsWithAnchor: row.lastChild === end
  };
};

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
        expect(change('abcd', to)).toStrictEqual({ shown: to, moved, endsWithAnchor: true });
      });
    });
  });

  describe('GIVEN: a row of text, where someone can have selected some of it', () => {
    describe('WHEN: any one cell moves to any other place', () => {
      it('THEN: no more than one cell moves, so the text in the others stays selected', () => {
        const places = [0, 1, 2, 3, 4, 5];
        const moves = places.flatMap((from) => places.filter((to) => to !== from).map((to) => ({ from, to })));

        expect(moves).toHaveLength(30);

        for (const { from, to } of moves) {
          const order = [...'abcdef'];

          order.splice(to, 0, ...order.splice(from, 1));

          const { shown, moved } = change('abcdef', order.join(''));

          expect(shown).toBe(order.join(''));
          expect(moved).toHaveLength(1);
        }
      });
    });
  });
});
