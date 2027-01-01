import { scrollNatTableCellVerticallyIntoView } from './scroll-target.util';

const HEADER_HEIGHT = 40;
const REGION_HEIGHT = 200;

/** `cellTop` is measured from the top of the region. */
const setupRegion = (config: {
  readonly cellTop: number;
  readonly cellHeight: number;
  readonly scale?: number;
}): { region: HTMLElement; cell: HTMLElement } => {
  const { cellTop, cellHeight, scale = 1 } = config;
  const region = document.createElement('div');
  const cell = document.createElement('div');

  vi.spyOn(region, 'offsetHeight', 'get').mockReturnValue(REGION_HEIGHT);
  vi.spyOn(region, 'clientHeight', 'get').mockReturnValue(REGION_HEIGHT);
  vi.spyOn(region, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 800, REGION_HEIGHT * scale));
  vi.spyOn(cell, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100 + cellTop * scale, 160, cellHeight * scale));
  region.scrollTop = 1000;

  return { region, cell };
};

describe('FEATURE: virtual table vertical focus visibility', () => {
  describe('GIVEN: a scrolled region with a sticky header', () => {
    it.each([
      { position: 'below the view', cellTop: 250, cellHeight: 50, expected: 1100 },
      { position: 'under the header', cellTop: 10, cellHeight: 50, expected: 970 },
      { position: 'fully in view', cellTop: 40, cellHeight: 160, expected: 1000 },
      { position: 'below the view and taller than it', cellTop: 180, cellHeight: 400, expected: 1140 }
    ])('WHEN: the cell is $position THEN: it scrolls only as far as needed', ({ cellTop, cellHeight, expected }) => {
      const { region, cell } = setupRegion({ cellTop, cellHeight });

      scrollNatTableCellVerticallyIntoView(region, cell, HEADER_HEIGHT);

      expect(region.scrollTop).toBe(expected);
    });

    it.each([0.5, 2])('WHEN: the grid is shown at scale %d THEN: it scrolls as far as at full size', (scale) => {
      const { region, cell } = setupRegion({ cellTop: 250, cellHeight: 50, scale });

      scrollNatTableCellVerticallyIntoView(region, cell, HEADER_HEIGHT);

      expect(region.scrollTop).toBe(1100);
    });
  });
});
