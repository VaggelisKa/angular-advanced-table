/** Compares two row indices, with ties in source order. */
export type RowComparator = (a: number, b: number) => number;

export type LastSort = {
  id: string | null;
  desc: boolean;
  /** Row indices. */
  order: number[];
  /** Whether `order` came from the order before it, and not from the source order. */
  isContinued: boolean;
};

/** `null` compares as the number 0. */
const typeOfKey = (key: unknown): string => (key === null ? 'number' : typeof key);

/**
 * Whether every start order ends in the same result. TanStack's built-in functions contradict
 * themselves on some mixes, such as `null` and `0` (each comes before the other), and before 9.3.6
 * on `NaN`. Which row comes first then depends on where the sort started.
 */
export const haveOneOrder = (keys: readonly unknown[], skipUndefined: boolean): boolean => {
  const type = typeOfKey(keys.find((key) => key !== undefined));

  return (
    type !== 'object' &&
    type !== 'function' &&
    keys.every((key) => (skipUndefined && key === undefined) || (typeOfKey(key) === type && !Number.isNaN(key))) &&
    !(keys.includes(null) && keys.includes(0))
  );
};

const isInOrder = (rowCount: number, compare: RowComparator): boolean => {
  for (let index = 1; index < rowCount; index += 1) {
    if (compare(index - 1, index) > 0) {
      return false;
    }
  }

  return true;
};

/**
 * After new data the last order means nothing, and the source order may already be close to the
 * result. Compares rows far apart, because small changes only move rows a little. If nearly all
 * pairs are in the wrong order it fits too: a later column was turned around.
 */
const stillFits = (order: readonly number[], compare: RowComparator): boolean => {
  const step = Math.ceil(order.length / 64);
  let balance = 0;

  for (let index = step; index < order.length; index += step) {
    balance += Math.sign(compare(order[index - step], order[index]));
  }

  // At least three quarters of the pairs agree.
  return Math.abs(balance) * step * 2 >= order.length;
};

/** Rows that are almost in order sort several times faster, so start from the last order of the same columns. */
export const continueLastSort = (
  last: LastSort,
  { id, desc }: Pick<LastSort, 'id' | 'desc'>,
  rowCount: number,
  compare: RowComparator
): number[] => {
  if (last.id !== id || last.order.length > rowCount || isInOrder(rowCount, compare)) {
    last.order = [];
  } else if (last.desc !== desc) {
    // V8 also sorts a reversed order fast, but WebKit does not.
    last.order.reverse();
  } else if (!stillFits(last.order, compare)) {
    last.order = [];
  }

  last.id = id;
  last.desc = desc;
  last.isContinued = last.order.length > 0;

  for (let index = last.order.length; index < rowCount; index += 1) {
    last.order.push(index);
  }

  return last.order.sort(compare);
};
