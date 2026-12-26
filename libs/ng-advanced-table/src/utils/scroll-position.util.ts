/**
 * Records the scroll offsets of an element and its ancestors, and returns a
 * function that puts back those that moved. WebKit can reset them while cells
 * are replaced: it lays out the region, a size container, before it creates
 * boxes for new cells, so the content is briefly too short for the offset.
 */
export const recordScrollPositions = (innermost: HTMLElement | null): (() => void) => {
  const positions: { element: HTMLElement; left: number; top: number }[] = [];

  for (let element = innermost; element; element = element.parentElement) {
    positions.push({ element, left: element.scrollLeft, top: element.scrollTop });
  }

  return () => {
    const moved = positions.filter(({ element, left, top }) => element.scrollLeft !== left || element.scrollTop !== top);

    for (const { element, left, top } of moved) element.scrollTo({ left, top, behavior: 'instant' });
  };
};
