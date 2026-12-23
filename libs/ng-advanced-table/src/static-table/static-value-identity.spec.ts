import { Component, getDebugNode, input, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { StaticRowHost, columns, products } from '../test-helpers/static-row-host.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';
import { NatStaticValue } from './static-value.directive';

type Detail = { label: string } | null | undefined;

@Component({ selector: 'test-detail', template: '<span data-testid="detail">{{ value()?.label }}</span>' })
class DetailCell {
  public readonly value = input.required<Detail>();
}

describe('FEATURE: Raw accessor values in a static component', () => {
  afterEach(() => vi.restoreAllMocks());

  describe.each([false, true])('GIVEN: a component column with immutableRows=%s', (immutable) => {
    describe('WHEN: a row republishes an object, replaces it with an equal copy and clears the field', () => {
      it('THEN: it preserves the component and forwards only changed references, including null and undefined', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);
        const host = fixture.componentInstance;
        const [record] = products(1);
        const first = { label: 'Stock' };
        const changes = vi.spyOn(NatStaticValue.prototype, 'ngOnChanges');

        host.immutable.set(immutable);
        host.columns.set([columns[0], { accessorKey: 'detail', header: 'Detail', meta: { staticValueComponent: DetailCell } }]);
        host.rows.set([{ ...record, detail: first }]);
        await fixture.whenStable();

        const node = (): HTMLElement => queryRequired(fixture, '[data-testid="detail"]');
        const original = node();
        const component = getDebugNode(original)?.injector.get(DetailCell);

        assert.isDefined(component);
        expect(component.value()).toBe(first);
        expect(original.textContent).toBe(first.label);

        const publish = async (detail: Detail, writes: 0 | 1): Promise<void> => {
          changes.mockClear();
          host.rows.set([{ ...record, detail }]);
          await fixture.whenStable();
          expect(node()).toBe(original);
          expect(changes).toHaveBeenCalledTimes(writes);
          expect(component.value()).toBe(detail);
          expect(original.textContent).toBe(detail?.label ?? '');
        };

        await publish(first, 0);
        await publish({ ...first }, 1);
        await publish(null, 1);
        await publish(null, 0);
        await publish(undefined, 1);
        await publish(first, 1);
      });
    });
  });
});
