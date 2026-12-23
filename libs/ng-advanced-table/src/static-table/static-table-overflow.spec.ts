import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import { buildRows, columns } from '../test-helpers/table-data.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

@Component({
  selector: 'test-overflow-host',
  host: { 'data-testid': 'outer-theme' },
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [accessibleName]="label()" [caption]="caption()" [columns]="columns" [data]="rows()" />
    </nat-table-surface>
  `
})
class OverflowHost {
  public readonly label = signal('Services');
  public readonly caption = signal('');
  public readonly rows = signal(buildRows(1));
  protected readonly columns = columns;
}

async function mountTable(): Promise<{ fixture: ComponentFixture<OverflowHost>; region: HTMLElement; table: HTMLTableElement }> {
  const fixture = TestBed.createComponent(OverflowHost);

  await fixture.whenStable();

  const root = fixture.nativeElement as HTMLElement;
  const region = root.querySelector<HTMLElement>('[data-testid="nat-table-static-region"]');
  const table = root.querySelector<HTMLTableElement>('[data-testid="nat-table-static"]');

  if (!region || !table) throw new Error('Expected the native table and its scroll region.');

  return { fixture, region, table };
}

describe('FEATURE: Native table overflow measurement', () => {
  describe('GIVEN: a shared resize observer', () => {
    const defaults = document.createElement('style');
    const observe = vi.fn();
    const unobserve = vi.fn();
    const disconnect = vi.fn();
    let notify: (...targets: Element[]) => void;
    const observer = vi.fn(
      class {
        public readonly observe = observe;
        public readonly unobserve = unobserve;
        public readonly disconnect = disconnect;

        public constructor(callback: ResizeObserverCallback) {
          notify = (...targets): void =>
            callback(
              targets.map((target) => ({ target }) as ResizeObserverEntry),
              this
            );
        }
      }
    );

    beforeEach(() => {
      // jsdom cannot resolve the overflow shorthand through theme variables.
      // Supply the longhands before mount so setup causes no style mutations.
      defaults.textContent = '[data-testid="nat-table-static-region"] { overflow-x: auto; overflow-y: auto; }';
      document.head.append(defaults);
      vi.clearAllMocks();
      vi.stubGlobal('ResizeObserver', observer);
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    });

    afterEach(() => {
      defaults.remove();
      vi.unstubAllGlobals();
    });

    describe('WHEN: the table grows and both observed boxes resize together', () => {
      it('THEN: it measures the wrapper once per delivery and never observes rows or cells', async () => {
        const { region, table, fixture } = await mountTable();
        const width = vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(0);
        const height = vi.spyOn(region, 'scrollHeight', 'get').mockReturnValue(0);

        notify(region, table);
        expect(region.hasAttribute('tabindex')).toBe(false);
        fixture.componentInstance.rows.set(buildRows(100));
        await fixture.whenStable();
        expect(observe).toHaveBeenCalledTimes(2);
        expect(observe).toHaveBeenCalledWith(region);
        expect(observe).toHaveBeenCalledWith(table);
        expect(width).toHaveBeenCalledTimes(1);
        height.mockReturnValue(2000);
        notify(table, region);
        expect(width).toHaveBeenCalledTimes(2);
        expect(height).toHaveBeenCalledTimes(2);
        expect(region.tabIndex).toBe(0);
        expect(region.getAttribute('aria-label')).toBe('Services');

        const setAttribute = vi.spyOn(region, 'setAttribute');

        notify(table);
        expect(setAttribute).not.toHaveBeenCalled();
        height.mockReturnValue(0);
        notify(table);
        expect(region.hasAttribute('role')).toBe(false);
        expect(region.hasAttribute('tabindex')).toBe(false);
        expect(region.hasAttribute('aria-label')).toBe(false);
      });
    });

    describe('WHEN: a visible caption replaces the label and is removed again', () => {
      it('THEN: it updates the active name without remeasuring or replacing the observer', async () => {
        const { region, table, fixture } = await mountTable();
        const width = vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(600);

        notify(region);
        fixture.componentInstance.caption.set('Υπηρεσίες');
        await fixture.whenStable();
        expect(region.hasAttribute('aria-label')).toBe(false);
        expect(region.getAttribute('aria-labelledby')).toBe(table.caption?.id);
        fixture.componentInstance.label.set('New services');
        fixture.componentInstance.caption.set('');
        await fixture.whenStable();
        expect(region.hasAttribute('aria-labelledby')).toBe(false);
        expect(region.getAttribute('aria-label')).toBe('New services');
        expect(width).toHaveBeenCalledTimes(1);
        expect(observe).toHaveBeenCalledTimes(2);
        expect(disconnect).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: only one overflowing axis accepts keyboard scrolling', () => {
      it('THEN: it ignores clipped, hidden and visible axes independently', async () => {
        const { region } = await mountTable();

        vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(600);
        vi.spyOn(region, 'scrollHeight', 'get').mockReturnValue(400);
        region.style.overflowX = 'clip';
        region.style.overflowY = 'visible';
        notify(region);
        expect(region.hasAttribute('tabindex')).toBe(false);
        region.style.overflowY = 'auto';
        notify(region);
        expect(region.tabIndex).toBe(0);
        region.style.overflowY = 'hidden';
        notify(region);
        expect(region.hasAttribute('role')).toBe(false);
        expect(region.hasAttribute('tabindex')).toBe(false);
        region.style.overflowX = 'scroll';
        notify(region);
        expect(region.tabIndex).toBe(0);
      });
    });

    describe('WHEN: styles change without a resize', () => {
      it('THEN: it batches inherited theme changes and releases the ancestor on teardown', async () => {
        const { region, table, fixture } = await mountTable();
        const outer = region.closest<HTMLElement>('[data-testid="outer-theme"]');

        if (!outer) throw new Error('Expected the outer theme host.');

        const width = vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(600);

        notify(region, table);
        outer.setAttribute('aria-label', 'Unrelated');
        table.setAttribute('data-theme', 'fixed');
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(2);
        outer.setAttribute('data-theme', 'fixed');
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(3);
        expect(observe).toHaveBeenLastCalledWith(region);
        expect(width).toHaveBeenCalledTimes(1);
        notify(region, table);
        expect(width).toHaveBeenCalledTimes(2);
        outer.style.setProperty('--nat-table-region-overflow-x', 'clip');
        outer.classList.add('fixed');
        outer.removeAttribute('data-theme');
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(4);
        expect(width).toHaveBeenCalledTimes(2);
        fixture.destroy();
        outer.setAttribute('data-theme', 'fixed');
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(4);
        expect(unobserve).toHaveBeenCalledTimes(4);
        expect(disconnect).toHaveBeenCalledTimes(1);
      });

      it('THEN: it batches wrapper changes, ignores descendants and cancels pending work on teardown', async () => {
        const { region, table, fixture } = await mountTable();
        const width = vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(600);

        notify(region);
        table.classList.add('updated');
        table.style.width = '600px';
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(2);
        region.style.overflowX = 'hidden';
        region.style.overflowY = 'hidden';
        region.classList.add('updated');
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(3);
        expect(observe).toHaveBeenLastCalledWith(region);
        expect(width).toHaveBeenCalledTimes(1);
        notify(region);
        expect(region.hasAttribute('role')).toBe(false);
        expect(width).toHaveBeenCalledTimes(2);

        region.classList.remove('updated');
        fixture.destroy();
        region.style.overflowX = 'auto';
        await Promise.resolve();
        expect(observe).toHaveBeenCalledTimes(3);
        expect(unobserve).toHaveBeenCalledTimes(3);
        expect(disconnect).toHaveBeenCalledTimes(1);
      });
    });

    describe('WHEN: overflow returns before the user leaves a focused wrapper', () => {
      it('THEN: it cancels pending blur cleanup and keeps the restored tab stop', async () => {
        const { region } = await mountTable();
        const width = vi.spyOn(region, 'scrollWidth', 'get').mockReturnValue(600);

        notify(region);
        region.focus();
        width.mockReturnValue(0);
        notify(region);
        expect(document.activeElement).toBe(region);
        expect(region.getAttribute('tabindex')).toBe('-1');
        width.mockReturnValue(600);
        notify(region);
        region.blur();
        expect(region.tabIndex).toBe(0);
      });
    });

    describe('WHEN: two tables unmount independently', () => {
      it('THEN: it releases each pair of targets and disconnects after the last table', async () => {
        const first = await mountTable();
        const second = await mountTable();

        expect(observer).toHaveBeenCalledTimes(1);
        first.fixture.destroy();
        expect(unobserve).toHaveBeenCalledWith(first.region);
        expect(unobserve).toHaveBeenCalledWith(first.table);
        expect(disconnect).not.toHaveBeenCalled();
        vi.spyOn(second.region, 'scrollWidth', 'get').mockReturnValue(600);
        notify(first.table, second.region);
        expect(second.region.tabIndex).toBe(0);
        second.fixture.destroy();
        expect(unobserve).toHaveBeenCalledTimes(4);
        expect(disconnect).toHaveBeenCalledTimes(1);
      });
    });
  });
});
