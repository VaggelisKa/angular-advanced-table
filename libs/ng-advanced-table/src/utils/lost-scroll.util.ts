import { recordScrollPositions } from './scroll-position.util';

/** How far the end of a table above the view may move, as what follows the table can change with it. */
const MOVED_END_PX = 100;

/** How far a row is from the start of its table. Scrolling does not change it. */
const getDistance = (row: Element): number =>
  row.getBoundingClientRect().top - (row.closest('table')?.getBoundingClientRect().top ?? 0);

/** How high the rows in front of `row` are together, at their current heights. */
const getHeightAbove = (row: Element, rows: Element[]): number =>
  rows.slice(0, rows.indexOf(row)).reduce((sum, element) => sum + element.getBoundingClientRect().height, 0);

const getRows = (region: HTMLElement): Element[] => Array.from(region.querySelectorAll('tbody tr'));

/**
 * Remembers the first visible row of a table region. The returned function tells
 * whether it is still in place. When the table above it changed, it may move by
 * its own height, because the browser can hold on to the row next to it. A row
 * that a sort took to another part of the table is not in place, even if the
 * browser scrolled along with it. Rows added or removed above it are no sort.
 *
 * When the user looks at something below the table, the end of the table has to
 * stay in place instead. Without either, the browser decides.
 */
const watchVisibleRow = (region: HTMLElement): (() => boolean) => {
  const { top, bottom } = region.getBoundingClientRect();

  if (bottom <= 0) return () => Math.abs(region.getBoundingClientRect().bottom - bottom) <= MOVED_END_PX;

  const rows = getRows(region);
  const row = rows.find((element) => element.getBoundingClientRect().bottom > Math.max(top, 0));

  if (!row) return () => true;

  const before = row.getBoundingClientRect();
  const distance = getDistance(row);

  return () => {
    if (!row.isConnected) return false;

    const known = new Set(rows);
    const heightBefore = getHeightAbove(
      row,
      rows.filter(({ isConnected }) => isConnected)
    );
    const heightAfter = getHeightAbove(
      row,
      getRows(region).filter((element) => known.has(element))
    );

    // Within one screen, live data moved a few rows past this one, and the browser rightly holds on to it.
    if (Math.abs(heightAfter - heightBefore) > innerHeight) return false;

    const after = row.getBoundingClientRect();
    const isSameAbove = Math.abs(getDistance(row) - distance) <= 1;

    return Math.abs(after.top - before.top) <= (isSameAbove ? 1 : Math.max(before.height, after.height));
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
