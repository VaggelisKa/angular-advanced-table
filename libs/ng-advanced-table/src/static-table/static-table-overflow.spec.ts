import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import { buildRows, columns } from '../test-helpers/table-data.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTable } from './static-table';

@Component({
  selector: 'test-overflow-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="columns" [data]="rows()" accessibleName="Services" />
    </nat-table-surface>
  `
})
class OverflowHost {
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
      vi.clearAllMocks();
      vi.stubGlobal('ResizeObserver', observer);
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    });

    afterEach(() => {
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
