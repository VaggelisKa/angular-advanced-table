import type { Item } from './static-row-order';

type Id = Item['id'];

/** The row whose element another one takes over. `@for` tracks both by the same id. */
export type TakenRows = Map<Id, Id>;

/**
 * Content of the app keeps its own state, and a translated page has elements in place of the text
 * that Angular updates. Focus, what the app set by hand, or the fading color of a selected row would
 * pass to the next record too.
 */
const canTakeOver = (row: HTMLTableRowElement | undefined, id: Id): boolean =>
  row?.dataset['rowId'] === id &&
  /^(data-row|is-last|before-group| )+$/.test(row.className) &&
  !row.matches(':focus-within, [style], [hidden], [inert], [title], [aria-selected="true"], [data-selected="true"]') &&
  !row.querySelector('[data-active], [title], .rendered-cell:not(.is-plain), .data-cell-content :first-child');

/**
 * Rows that come in take over the elements of rows that left, which is faster than new ones. They
 * only do so between the same two rows that stay, because an element from elsewhere would have to move.
 */
export const takeOverRows = (
  shown: readonly Item[],
  items: readonly (Item & { readonly subHeader?: unknown })[],
  takenRows: TakenRows,
  body: HTMLTableSectionElement
): void => {
  takenRows.clear();

  if (!shown.length || items.every(({ id }, place) => id === shown.at(place)?.id)) return;

  // The marking would stay in the page, on other text. `isCollapsed` misses one in a shadow root.
  if (body.ownerDocument.getSelection()?.type === 'Range') return;

  const before = new Set(shown.map(({ id }) => id));
  const after = new Set(items.map(({ id }) => id));
  let place = 0;

  for (const { id, subHeader } of items) {
    if (before.has(id)) {
      while (place < shown.length && shown[place].id !== id) place++;

      place++;
      continue;
    }

    const left = shown.at(place)?.id;

    if (left === undefined || after.has(left)) continue;

    if (!subHeader && canTakeOver(body.rows[place], left)) takenRows.set(id, left);

    place++;
  }
};
