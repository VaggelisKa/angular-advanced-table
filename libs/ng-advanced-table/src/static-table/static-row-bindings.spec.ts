import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { NatTableState } from '../domain-logic/table.state';
import { StaticRowHost, columns } from '../test-helpers/static-row-host.helper';
import { Counter } from '../test-helpers/static-value-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

describe('FEATURE: Static table row bindings', () => {
  afterEach(() => vi.restoreAllMocks());

  describe.each([false, true])('GIVEN: a keyed table with a value component set to %s', (component) => {
    describe.each([false, true])('WHEN: selection and grouping change with immutableRows=%s', (immutable) => {
      it('THEN: it skips empty group lookups and updates selection and dividers on the same rows', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);
        const host = fixture.componentInstance;
        const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
        const selected = (): (string | null)[] => rows().map((row) => row.getAttribute('data-selected'));
        const marked = (name: string): boolean[] => rows().map((row) => row.classList.contains(name));
        const [id, price] = columns;
        const [a, b, c] = host.rows();
        const records = [a, { ...b, price: a.price }, c];

        host.columns.set([id, component ? { ...price, meta: { staticValueComponent: Counter } } : price]);
        host.immutable.set(immutable);
        host.rows.set(records);
        host.state.set({ rowSelection: { [a.id]: true } });
        await fixture.whenStable();

        const mounted = rows();
        const region = fixture.debugElement.query(By.css('[data-testid="nat-table-static-region"]'));
        const state = region.injector.get(NatTableState);
        const empty = state.subHeaderGroups();
        const lookup = vi.spyOn(empty, 'get');
        const neighbor = vi.spyOn(empty, 'has');

        expect(queryAll(fixture, '[data-testid="counter"]')).toHaveLength(component ? 3 : 0);
        expect(selected()).toStrictEqual(['true', 'false', 'false']);
        expect(mounted.every((row) => !row.hasAttribute('aria-selected'))).toBe(true);
        host.selectable.set(false);
        host.rows.set(records.toReversed());
        await fixture.whenStable();
        expect(state.subHeaderGroups()).toBe(empty);
        expect(lookup).not.toHaveBeenCalled();
        expect(neighbor).not.toHaveBeenCalled();
        expect(selected()).toStrictEqual([null, null, null]);
        expect(rows().every((row, i) => row === mounted[2 - i])).toBe(true);
        expect(marked('is-last')).toStrictEqual([false, false, true]);

        host.selectable.set(true);
        host.state.set({ rowSelection: { [b.id]: true } });
        host.rows.set(records);
        host.group.set('price');
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-sub-header-row"]')).toHaveLength(2);
        expect(rows().every((row, i) => row === mounted[i])).toBe(true);
        expect(selected()).toStrictEqual(['false', 'true', 'false']);
        expect(marked('before-group')).toStrictEqual([false, true, false]);
        expect(marked('is-last')).toStrictEqual([false, false, true]);

        host.group.set(undefined);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-sub-header-row"]')).toHaveLength(0);
        expect(marked('before-group')).toStrictEqual([false, false, false]);
        expect(selected()).toStrictEqual(['false', 'true', 'false']);
      });
    });
  });
});
