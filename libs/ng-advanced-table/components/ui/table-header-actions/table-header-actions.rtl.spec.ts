import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { MoveScrollHost } from '../../test-helpers/move-scroll-host.helper';
import {
  getHeaderActionsMenuButton,
  getHeaderColumnIds,
  getOpenMenuItem,
  getOpenMoveMenuItem
} from '../../test-helpers/table-dom.helper';

describe('FEATURE: Header menu of a right-to-left table', () => {
  let fixture: ComponentFixture<MoveScrollHost>;

  const openMenu = async (columnId: string): Promise<void> => {
    getHeaderActionsMenuButton(fixture, columnId).click();
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(MoveScrollHost);
    fixture.componentInstance.direction.set('rtl');
    fixture.componentInstance.state.set({});
  });

  describe.each([
    { renderer: 'grid', isStatic: false },
    { renderer: 'static table', isStatic: true }
  ])('GIVEN: a $renderer, whose first column is on the right', ({ isStatic }) => {
    beforeEach(async () => {
      fixture.componentInstance.isStatic.set(isStatic);
      await fixture.whenStable();
    });

    describe.each([
      { direction: 'left', order: ['name', 'status', 'region'] },
      { direction: 'right', order: ['region', 'name', 'status'] }
    ] as const)('WHEN: Move $direction is chosen', ({ direction, order }) => {
      it('THEN: it moves the column to that side of the screen', async () => {
        await openMenu('region');
        getOpenMoveMenuItem(direction, 'region').click();
        await fixture.whenStable();

        expect(getHeaderColumnIds(fixture)).toStrictEqual(order);
      });
    });

    describe('WHEN: the menu of the first column opens', () => {
      it('THEN: only Move left is available', async () => {
        await openMenu('name');

        expect(getOpenMoveMenuItem('left', 'name').getAttribute('aria-disabled')).toBe('false');
        expect(getOpenMoveMenuItem('right', 'name').getAttribute('aria-disabled')).toBe('true');
      });
    });

    describe.each([
      { side: 'left', otherSide: 'right', pinning: { start: [], end: ['region'] } },
      { side: 'right', otherSide: 'left', pinning: { start: ['region'], end: [] } }
    ] as const)('WHEN: Pin $side is chosen', ({ side, otherSide, pinning }) => {
      it('THEN: it pins the column to that side of the screen and offers to unpin it there', async () => {
        await openMenu('region');
        getOpenMenuItem(side, 'region').click();
        await fixture.whenStable();

        expect(fixture.componentInstance.state().columnPinning).toStrictEqual(pinning);

        await openMenu('region');

        expect(getOpenMenuItem(side, 'region').textContent.trim()).toBe(`Unpin ${side}`);
        expect(getOpenMenuItem(otherSide, 'region').textContent.trim()).toBe(`Pin ${otherSide}`);

        getOpenMenuItem(side, 'region').click();
        await fixture.whenStable();

        expect(fixture.componentInstance.state().columnPinning).toStrictEqual({ start: [], end: [] });
      });
    });
  });
});
