/**
 * Records the scroll offsets of every ancestor and returns a function that puts
 * back those that moved. WebKit can reset an ancestor while cells are replaced:
 * it lays out the region, a size container, before it creates boxes for new
 * cells, so the content is briefly too short for the current offset.
 */
export const recordScrollPositions = (host: HTMLElement): (() => void) => {
  const positions: { element: HTMLElement; left: number; top: number }[] = [];

  for (let element = host.parentElement; element; element = element.parentElement) {
    positions.push({ element, left: element.scrollLeft, top: element.scrollTop });
  }

  return () => {
    // Read all offsets first. Scrolling one element must not hide that another moved.
    const moved = positions.filter(({ element, left, top }) => element.scrollLeft !== left || element.scrollTop !== top);

    for (const { element, left, top } of moved) element.scrollTo({ left, top, behavior: 'instant' });
  };
};
