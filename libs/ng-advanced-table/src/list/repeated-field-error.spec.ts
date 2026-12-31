import { Component, ErrorHandler, signal } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';
import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import type { ListFields, Order } from '../test-helpers/list-fields-host.helper';
import { Badge, createListFields } from '../test-helpers/list-fields-host.helper';
import type { NatListItemLayout } from './common/list-layout.type';

type Column = Partial<ColumnDef<Order>>;

@Component({ selector: 'test-broken', template: '' })
class Broken {
  public constructor() {
    throw new Error('broken record');
  }
}

const orBroken = (read: () => unknown): unknown => {
  try {
    return read();
  } catch {
    return Broken;
  }
};

const badge = (value: unknown): unknown => flexRenderComponent(Badge, { inputs: { value } });

const failures: { kind: string; column: (read: () => string) => Column; working: string; layout?: NatListItemLayout }[] = [
  { kind: 'a callback that returns text', column: (read) => ({ cell: () => read() }), working: 'ok' },
  { kind: 'a callback that returns a component', column: (read) => ({ cell: () => badge(read()) }), working: 'ok' },
  { kind: 'a callback that returns nothing', column: (read) => ({ cell: (): unknown => read() && null }), working: '' },
  { kind: 'the constructor of a component', column: (read) => ({ cell: () => orBroken(() => badge(read())) }), working: 'ok' },
  { kind: 'the constructor of a component instead of text', column: (read) => ({ cell: () => orBroken(read) }), working: 'ok' },
  {
    kind: 'a callback in a field without a visible label',
    column: (read) => ({ cell: () => read(), meta: { hiddenHeaderLabel: 'Status' } }),
    working: 'ok',
    layout: 'flow'
  },
  { kind: 'the text of a value', column: (read) => ({ accessorFn: () => ({ toString: read }) }), working: 'ok' }
];

describe('FEATURE: a list field that fails more than once', () => {
  let fields: ListFields;
  let handleError: ReturnType<typeof vi.fn<(error: unknown) => void>>;

  beforeEach(() => {
    handleError = vi.fn<(error: unknown) => void>();
    fields = createListFields({ provide: ErrorHandler, useValue: { handleError } });
    fields.setStatus('one');
  });

  describe.each(failures)('GIVEN: $kind', ({ column, working, layout = 'grid' }) => {
    describe('WHEN: it keeps failing, works again and fails with the same message', () => {
      it('THEN: each of the two failures is reported once', async () => {
        const fails = signal(false);
        const pass = signal(0);

        fields.host.layout.set(layout);
        fields.host.status.set(
          column(() => {
            pass();

            if (fails()) throw new Error('broken record');

            return 'ok';
          })
        );
        await fields.fixture.whenStable();

        for (const reports of [1, 2]) {
          fails.set(true);
          await expect(fields.fixture.whenStable()).rejects.toThrow('broken record');

          const changes = [
            (): void => pass.update((count) => count + 1),
            (): void => fields.host.order.update((order) => order.toReversed()),
            (): void => fields.host.shown.set(false),
            (): void => fields.host.shown.set(true),
            (): void => fields.host.navigation.update((navigation) => !navigation)
          ];

          for (const change of changes) {
            change();
            await fields.fixture.whenStable();
          }

          expect(fields.texts()).toStrictEqual(['']);
          expect(handleError).toHaveBeenCalledTimes(reports);

          fails.set(false);
          await fields.fixture.whenStable();
          expect(fields.texts()).toStrictEqual([working]);
        }
      });
    });
  });

  describe('GIVEN: a text field and a component that fail in the same update', () => {
    it('THEN: both errors are reported, and again only for new records', async () => {
      const pass = signal(0);

      fields.host.status.set({
        cell: (): string => {
          pass();

          throw new Error('broken text');
        }
      });
      fields.host.others.set([{ id: 'broken', header: 'Broken', cell: (): typeof Broken => Broken }]);

      for (const updates of [1, 2]) {
        fields.setStatus('new', 'new');
        await expect(fields.fixture.whenStable()).rejects.toThrow('broken');
        pass.set(updates);
        await fields.fixture.whenStable();

        expect(fields.texts('id')).toStrictEqual(['a', 'b']);
        expect(handleError.mock.calls.map(String).toSorted()).toStrictEqual(
          ['Error: broken record', 'Error: broken text'].flatMap((message) => Array.from({ length: updates }, () => message))
        );
      }
    });
  });

  describe('GIVEN: a failing callback', () => {
    it.each<{ kind: string; between: Column; projected?: boolean; shown: string }>([
      { kind: 'a projected template', between: {}, projected: true, shown: 'one|list|0|a' },
      { kind: 'the plain value', between: {}, shown: 'one' },
      { kind: 'another callback', between: { cell: (): string => 'other' }, shown: 'other' }
    ])('THEN: it reports its error again after $kind filled the field', async ({ between, projected = false, shown }) => {
      const failing: Column = {
        cell: () => {
          throw new Error('broken record');
        }
      };

      for (const reports of [1, 2]) {
        fields.host.projected.set(false);
        fields.host.status.set(failing);
        await expect(fields.fixture.whenStable()).rejects.toThrow('broken record');
        expect(handleError).toHaveBeenCalledTimes(reports);

        fields.host.projected.set(projected);
        fields.host.status.set(between);
        await fields.fixture.whenStable();
        expect(fields.texts()).toStrictEqual([shown]);
      }
    });
  });
});
