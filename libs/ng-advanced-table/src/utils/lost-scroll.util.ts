import { recordScrollPositions } from './scroll-position.util';

/** How far the end of a table above the view may move, as what follows the table can change with it. */
const MOVED_END_PX = 100;

/**
 * Remembers the first visible row of a table region. The returned function tells
 * whether it is still in place. It may move by its own height, because the
 * browser can hold on to the row next to it. When the user looks at something
 * below the table, the end of the table has to stay in place instead. Without
 * either, the browser decides.
 */
const watchVisibleRow = (region: HTMLElement): (() => boolean) => {
  const { top, bottom } = region.getBoundingClientRect();

  if (bottom <= 0) return () => Math.abs(region.getBoundingClientRect().bottom - bottom) <= MOVED_END_PX;

  const row = Array.from(region.querySelectorAll('tbody tr')).find(
    (element) => element.getBoundingClientRect().bottom > Math.max(top, 0)
  );

  if (!row) return () => true;

  const before = row.getBoundingClientRect();

  return () => {
    const after = row.getBoundingClientRect();

    return row.isConnected && Math.abs(after.top - before.top) <= Math.max(before.height, after.height);
  };
};

/**
 * Call it before a table changes. Returns a function that puts back the scroll
 * offsets that WebKit lost in that change, or `null` in other browsers and on a
 * server, which has no `CSS`.
 *
 * Safari 27 has scroll anchoring: it moves the offset itself to keep the
 * visible content in place, but it can still lose the position. There, put the
 * vertical offset back only if the visible row moved away. Other browsers
 * with scroll anchoring do not lose the position.
 */
export const recordLostScroll = (region: HTMLElement): (() => void) | null => {
  if (typeof CSS === 'undefined') return null;

  if (!CSS.supports('overflow-anchor', 'auto')) return recordScrollPositions(region);

  // Only WebKit on Apple systems knows this font.
  return CSS.supports('font', '-apple-system-body') ? recordScrollPositions(region, watchVisibleRow(region)) : null;
};
