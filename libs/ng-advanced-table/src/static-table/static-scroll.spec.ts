import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { PlainTableHost } from '../test-helpers/plain-table-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe('FEATURE: Scroll position when text cells are replaced', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;
  let position: { left: number; top: number };
  let scrollTo: ReturnType<typeof vi.fn>;

  const cells = (): HTMLElement[] => queryAll(fixture, '[data-testid^="nat-table-cell-"]');

  /** Plays WebKit, which moves the region to the start once the cells it was laid out with are gone. */
  const mount = async (sizing: 'fill' | 'fixed', left: number, top: number): Promise<HTMLElement[]> => {
    host.sizing.set(sizing);
    await fixture.whenStable();

    const mounted = cells();
    const region = queryRequired(fixture, '[data-testid="nat-table-static-region"]');

    position = { left, top };
    Object.defineProperties(region, {
      scrollLeft: { get: () => (mounted[0].isConnected ? position.left : 0) },
      scrollTop: { get: () => (mounted[0].isConnected ? position.top : 0) },
      scrollTo: { value: scrollTo }
    });

    return mounted;
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    scrollTo = vi.fn();
  });

  describe.each(['fill', 'fixed'] as const)('GIVEN: a scrolled region with %s widths', (sizing) => {
    describe('WHEN: a column gets a custom cell', () => {
      it('THEN: it returns to the position from before the update without an animation', async () => {
        const mounted = await mount(sizing, -30, 120);

        host.projected.set('amount');
        await fixture.whenStable();

        expect(mounted[0].isConnected).toBe(false);
        expect(scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollTo).toHaveBeenCalledWith({ left: -30, top: 120, behavior: 'instant' });
      });
    });

    describe('WHEN: the browser keeps the position', () => {
      it('THEN: it does not scroll', async () => {
        await mount(sizing, 0, 120);
        Object.defineProperty(cells()[0], 'isConnected', { value: true });

        host.projected.set('amount');
        await fixture.whenStable();

        expect(scrollTo).not.toHaveBeenCalled();
      });
    });
  });

  describe('GIVEN: a region at the start', () => {
    describe('WHEN: the cells are replaced', () => {
      it('THEN: it does not scroll', async () => {
        const mounted = await mount('fill', 0, 0);

        host.projected.set('amount');
        await fixture.whenStable();

        expect(mounted[0].isConnected).toBe(false);
        expect(scrollTo).not.toHaveBeenCalled();
      });
    });
  });

  describe('GIVEN: a scrolled region with default widths', () => {
    describe('WHEN: a data column is pinned, resized, hidden and shown', () => {
      it('THEN: the other cells stay in place, so there is no position to restore', async () => {
        const mounted = await mount('fill', 0, 120);

        for (const state of [
          { columnPinning: { start: ['id', 'amount'], end: [] } },
          { columnSizing: { amount: 140 } },
          { columnVisibility: { amount: false } },
          {}
        ]) {
          host.state.set(state);
          await fixture.whenStable();
          expect(mounted[0].isConnected).toBe(true);
          expect(mounted[2].isConnected).toBe(true);
        }

        expect(scrollTo).not.toHaveBeenCalled();
      });
    });
  });
});
