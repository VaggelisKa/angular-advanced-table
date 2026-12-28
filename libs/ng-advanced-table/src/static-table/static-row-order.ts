export type Item = { readonly id: string | symbol };

/**
 * `@for` moves a row alone if it goes up from the end. As soon as two rows move at once, it takes
 * out every row above one that goes up, and web components in them start again.
 *
 * Returns the items that stay in an order to show before the new one: those that go up come last,
 * in reverse. `undefined` if that does not pay off.
 */
export const firstStep = <TItem extends Item>(before: readonly Item[], after: readonly TItem[]): readonly TItem[] | undefined => {
  let same = 0;

  while (same < before.length && before[same].id === after.at(same)?.id) same++;

  if (same === before.length) return undefined;

  const places = new Map(before.map(({ id }, place) => [id, place]));
  // At their old places. A row that leaves is a gap, which `filter` skips.
  const staying: TItem[] = [];

  const order = after.flatMap((item) => {
    const place = places.get(item.id);

    if (place === undefined) return [];

    staying[place] = item;

    return place;
  });
  // The last places of the longest series of 1, 2, 3, … items that are in order already, and the
  // place before each place in its series.
  const ends: number[] = [];
  const previous: (number | undefined)[] = [];
  // `@for` takes out each item that comes after one from further down.
  let furthest = -1;
  let kept = 0;

  for (const place of order) {
    let length = ends.length;

    // Most rows keep their order, so only the others search.
    for (let start = 0; ends[length - 1] > place; ) {
      const middle = (start + length) >> 1;

      if (ends[middle] > place) length = middle;
      else start = middle + 1;
    }

    previous[place] = ends[length - 1];
    ends[length] = place;

    if (place > furthest) {
      furthest = place;
      kept++;
    }
  }

  const up = new Set<number>();
  let last = ends.at(-1);

  for (const place of order.reverse()) {
    if (place === last) last = previous[place];
    else if (place > (last ?? -1)) up.add(place);
  }

  // Two steps render twice, and take out twice each item that goes up.
  return order.length > ends.length + 1 && ends.length - kept > 2 * up.size
    ? [...staying.filter((_, place) => !up.has(place)), ...Array.from(up, (place) => staying[place])]
    : undefined;
};
