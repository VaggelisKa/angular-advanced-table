import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { MoveScrollHost } from '../../test-helpers/move-scroll-host.helper';
import { getByTestId, getHeaderActionsMenuButton, getHeaderColumnIds, getOpenMoveMenuItem } from '../../test-helpers/table-dom.helper';

/** Lays the headers out in DOM order, 100px each, in a 250px region with a sticky first column. */
const mockLayout = (region: HTMLElement): void => {
  const mockRect = (element: Element, left: () => number, width: number): void => {
    element.getBoundingClientRect = (): DOMRect => new DOMRect(left(), 0, width, 40);
  };

  mockRect(region, () => 0, 250);

  for (const header of Array.from(region.querySelectorAll('th'))) {
    const position = (): number => Array.from(header.parentElement?.children ?? []).indexOf(header);

    mockRect(header, () => (position() === 0 ? 0 : position() * 100 - region.scrollLeft), 100);
  }
};

describe('FEATURE: Scrolling to a column moved from its header menu', () => {
  let fixture: ComponentFixture<MoveScrollHost>;

  const move = async (columnId: string, direction: 'left' | 'right'): Promise<void> => {
    getHeaderActionsMenuButton(fixture, columnId).click();
    await fixture.whenStable();
    getOpenMoveMenuItem(direction, columnId).click();
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MoveScrollHost);
  });

  describe('GIVEN: a grid with a pinned column', () => {
    describe.each([
      { place: 'behind the pinned column', columnId: 'status', direction: 'left', scrollLeft: 100 },
      { place: 'past the viewport edge', columnId: 'region', direction: 'right', scrollLeft: 0 }
    ] as const)('WHEN: the menu moves a visible header $place', ({ columnId, direction, scrollLeft }) => {
      it('THEN: it keeps the whole header visible and focuses the menu button', async () => {
        await fixture.whenStable();

        const region = getByTestId('nat-table-region');

        mockLayout(region);
        region.scrollLeft = scrollLeft;
        await move(columnId, direction);

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region']);
        expect(document.activeElement).toBe(getHeaderActionsMenuButton(fixture, columnId));

        const { left, right } = getByTestId(`nat-table-header-${columnId}`).getBoundingClientRect();

        expect(left).toBeGreaterThanOrEqual(100);
        expect(right).toBeLessThanOrEqual(250);
      });
    });
  });

  describe('GIVEN: a static table, which has no scroll handling', () => {
    describe('WHEN: the menu moves a column', () => {
      it('THEN: it still moves', async () => {
        fixture.componentInstance.isStatic.set(true);
        await fixture.whenStable();
        await move('region', 'right');

        expect(getHeaderColumnIds(fixture)).toStrictEqual(['name', 'status', 'region']);
      });
    });
  });
});
