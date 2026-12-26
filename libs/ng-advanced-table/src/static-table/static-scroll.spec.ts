import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { PlainTableHost } from '../test-helpers/plain-table-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';

describe('FEATURE: Scroll position when columns change', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;
  let reset: boolean;
  let anchoring: boolean;

  /** Plays WebKit, which moves a scrolled element to the start when a column goes away. */
  const scrolled = (element: HTMLElement, left: number, top: number): ReturnType<typeof vi.fn> => {
    const scrollTo = vi.fn();
    const moved = (): boolean => reset && queryAll(fixture, '[data-testid="nat-table-cell-category"]').length === 0;

    Object.defineProperties(element, {
      scrollLeft: { configurable: true, get: () => (moved() ? 0 : left) },
      scrollTop: { configurable: true, get: () => (moved() ? 0 : top) },
      scrollTo: { configurable: true, value: scrollTo }
    });

    return scrollTo;
  };

  const region = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-static-region"]');

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    reset = true;
    anchoring = false;
    vi.stubGlobal('CSS', { supports: (property: string) => property === 'overflow-anchor' && anchoring });
    await fixture.whenStable();
  });

  afterEach(() => vi.unstubAllGlobals());

  describe.each(['fill', 'fixed'] as const)('GIVEN: %s widths, a scrolled region and a scrolled page around it', (sizing) => {
    beforeEach(async () => {
      host.sizing.set(sizing);
      await fixture.whenStable();
    });

    describe('WHEN: hiding a column moves both to the start', () => {
      it('THEN: it returns each to its own position without an animation', async () => {
        const inner = scrolled(region(), -30, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(inner.mock.calls).toStrictEqual([[{ left: -30, top: 120, behavior: 'instant' }]]);
        expect(outer.mock.calls).toStrictEqual([[{ left: 0, top: 900, behavior: 'instant' }]]);
      });
    });

    describe('WHEN: the browser keeps the position', () => {
      it('THEN: it does not scroll', async () => {
        const inner = scrolled(region(), 0, 120);

        reset = false;
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-cell-category"]')).toHaveLength(0);
        expect(inner).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: the browser anchors the visible content by moving the offset itself', () => {
      it('THEN: it leaves the offset alone', async () => {
        const inner = scrolled(region(), 0, 120);
        const outer = scrolled(fixture.nativeElement as HTMLElement, 0, 900);

        anchoring = true;
        host.state.set({ columnVisibility: { category: false } });
        await fixture.whenStable();

        expect(inner).not.toHaveBeenCalled();
        expect(outer).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: a column gets other markup for its cells', () => {
      it('THEN: it records the position before the table changes', async () => {
        const table = queryRequired(fixture, '[data-testid="nat-table-static"]');
        const before = table.outerHTML;
        const seen: string[] = [];

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: () => (seen.push(table.outerHTML), 120) });
        host.projected.set('amount');
        // This changes the class of the table element itself.
        host.sizing.set(sizing === 'fill' ? 'fixed' : 'fill');
        await fixture.whenStable();

        expect(seen[0]).toBe(before);
        expect(seen.at(-1)).toBe(table.outerHTML);
        expect(seen.at(-1)).not.toBe(before);
      });
    });

    describe('WHEN: only the data changes', () => {
      it('THEN: it never reads the position, which could force a layout', async () => {
        const read = vi.fn(() => 120);

        Object.defineProperty(region(), 'scrollTop', { configurable: true, get: read });
        host.items.set([
          { id: 'one', amount: null, category: 'B' },
          { id: 'two', amount: 2, category: 'A' }
        ]);
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-row"]')).toHaveLength(2);
        expect(read).not.toHaveBeenCalled();
      });
    });
  });
});
