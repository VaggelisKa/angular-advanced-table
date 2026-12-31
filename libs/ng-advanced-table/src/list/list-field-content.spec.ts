import { DestroyRef, inject, signal } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';
import { vi } from 'vitest';

import type { CellContext } from '../common/table-features.type';
import type { ListFields, Order } from '../test-helpers/list-fields-host.helper';
import { Badge, ContextBadge, createListFields } from '../test-helpers/list-fields-host.helper';
import { NatList } from './list';

describe('FEATURE: content in the fields of a list', () => {
  let fields: ListFields;

  beforeEach(() => {
    fields = createListFields();
  });

  describe('GIVEN: a cell callback that returns a component', () => {
    const suffix = signal('');
    const cell = vi.fn(({ getValue }: CellContext<Order>) =>
      getValue() === 'text' ? 'text' : flexRenderComponent(Badge, { inputs: { value: `${String(getValue())}${suffix()}` } })
    );

    beforeEach(async () => {
      suffix.set('');
      cell.mockClear();
      fields.host.status.set({ cell });
      await fields.fixture.whenStable();
    });

    it('THEN: it calls it once for each record', () => {
      expect(fields.all('badge').map(({ textContent }) => textContent)).toStrictEqual(['one', 'two']);
      expect(cell).toHaveBeenCalledTimes(2);
    });

    it('THEN: it keeps the component when the data or a signal changes', async () => {
      const badge = fields.all('badge')[0];

      fields.setStatus('new', 'two');
      await fields.fixture.whenStable();
      suffix.set('!');
      await fields.fixture.whenStable();

      expect(fields.all('badge')[0]).toBe(badge);
      expect(badge.textContent).toBe('new!');
      expect(Badge.destroyed).toBe(0);
    });

    it('THEN: it calls it only for the new record when the data and a signal change together', async () => {
      cell.mockClear();
      suffix.set('!');
      fields.setStatus('three', 'four');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['three!', 'four!']);
      expect(cell.mock.calls.map(([{ row }]) => row.original.status)).toStrictEqual(['three', 'four']);
    });

    it('THEN: it changes between text and component', async () => {
      fields.setStatus('text', 'two');
      await fields.fixture.whenStable();

      expect(fields.value().textContent).toBe(' text ');
      expect(Badge.destroyed).toBe(1);

      fields.setStatus('one', 'two');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['one', 'two']);
      expect(fields.all('badge')).toHaveLength(2);
    });

    it('THEN: it destroys the component with a hidden column', async () => {
      fields.host.shown.set(false);
      await fields.fixture.whenStable();
      cell.mockClear();
      suffix.set('!');
      await fields.fixture.whenStable();

      expect(Badge.destroyed).toBe(2);
      expect(cell).not.toHaveBeenCalled();
    });

    it('THEN: it keeps the component when the columns move', async () => {
      const badge = fields.all('badge')[0];

      fields.host.order.set(['status', 'id']);
      await fields.fixture.whenStable();

      expect(fields.all('nat-list-field', fields.all('nat-list-item')[0]).map(({ dataset }) => dataset['columnId'])).toStrictEqual([
        'status',
        'id'
      ]);
      expect(fields.all('badge')[0]).toBe(badge);
    });
  });

  describe('GIVEN: other content from a cell callback', () => {
    it('THEN: it gives a component class the cell of its record', async () => {
      fields.host.status.set({ cell: () => ContextBadge });
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['a', 'b']);
    });

    it('THEN: it starts with a new component when the callback changes between inputs and the bare component', async () => {
      const labelled = signal(true);

      fields.host.status.set({ cell: () => (labelled() ? flexRenderComponent(Badge, { inputs: { value: 'new' } }) : Badge) });
      await fields.fixture.whenStable();
      labelled.set(false);
      await fields.fixture.whenStable();

      expect(fields.all('badge').map(({ textContent }) => textContent)).toStrictEqual(['', '']);
      expect(Badge.destroyed).toBe(2);

      fields.setStatus('three', 'four');
      await fields.fixture.whenStable();

      expect(Badge.destroyed).toBe(2);

      labelled.set(true);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['new', 'new']);
      expect(Badge.destroyed).toBe(4);
    });

    it('THEN: it runs the callback in an injection context', async () => {
      fields.host.status.set({ cell: () => (inject(NatList) instanceof NatList ? 'injected' : '') });
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['injected', 'injected']);
    });

    it('THEN: it runs the clean-up of the callback when its field goes away', async () => {
      const cleanUp = vi.fn();

      fields.host.status.set({
        cell: () => {
          inject(DestroyRef).onDestroy(cleanUp);

          return 'text';
        }
      });
      await fields.fixture.whenStable();
      fields.host.order.set(['status', 'id']);
      await fields.fixture.whenStable();

      expect(cleanUp).not.toHaveBeenCalled();

      fields.host.shown.set(false);
      await fields.fixture.whenStable();

      expect(cleanUp).toHaveBeenCalledTimes(2);
    });

    it('THEN: it renders a template and follows its signals and the data', async () => {
      fields.host.status.set({ cell: () => fields.host.returned() });
      await fields.fixture.whenStable();

      const shown = fields.all('returned')[0];

      fields.host.suffix.set('!');
      fields.setStatus('new', 'two');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['new!', 'two!']);
      expect(fields.all('returned')[0]).toBe(shown);
    });
  });

  describe('GIVEN: a projected cell template', () => {
    it.each([false, true])('THEN: it gets the value and its place (navigation: %s)', async (navigation) => {
      fields.host.navigation.set(navigation);
      fields.host.projected.set(true);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['one|list|0|a', 'two|list|1|b']);

      const shown = fields.all('projected')[0];

      fields.host.suffix.set('!');
      fields.setStatus('new', 'two');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['new|list|0|a!', 'two|list|1|b!']);
      expect(fields.all('projected')[0]).toBe(shown);
    });

    it('THEN: it takes over from the callback and hands back to it', async () => {
      fields.host.status.set({ cell: () => flexRenderComponent(Badge, { inputs: { value: 'badge' } }) });
      fields.host.projected.set(true);
      await fields.fixture.whenStable();

      expect(fields.all('badge')).toHaveLength(0);

      fields.host.projected.set(false);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['badge', 'badge']);
      expect(fields.all('projected')).toHaveLength(0);
    });

    it.each([
      ['text', (status: unknown): unknown => status],
      ['a component', (status: unknown): unknown => flexRenderComponent(Badge, { inputs: { value: status } })]
    ])('THEN: it hands back a record that changed in place to a callback that returns %s', async (_, show) => {
      fields.host.status.set({ cell: ({ row }) => show(row.original.status) });
      await fields.fixture.whenStable();
      fields.host.projected.set(true);
      await fields.fixture.whenStable();
      fields.host.rows()[0].status = 'changed';
      fields.host.projected.set(false);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['changed', 'two']);
    });
  });

  describe('GIVEN: a column without a visible label', () => {
    const suffix = signal('');

    beforeEach(() => {
      suffix.set('');
      fields.host.status.set({
        meta: { hiddenHeaderLabel: 'State' },
        cell: ({ getValue }) =>
          getValue() === 'one' ? `one${suffix()}` : flexRenderComponent(Badge, { inputs: { value: getValue() } })
      });
    });

    it('THEN: it wraps text in an element only in the flow layout', async () => {
      await fields.fixture.whenStable();

      expect(fields.label().textContent).toBe(' State ');
      expect(fields.label().classList).toContain('sr-only');
      expect(fields.value().classList).toContain('list-field-value--fill');
      expect(fields.all('nat-list-field-text')).toHaveLength(0);

      fields.host.layout.set('flow');
      suffix.set('!');
      await fields.fixture.whenStable();

      expect(fields.all('nat-list-field-text').map(({ textContent }) => textContent)).toStrictEqual(['one!']);
      expect(fields.texts()).toStrictEqual(['one!', 'two']);

      suffix.set('?');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['one?', 'two']);
    });

    it('THEN: it keeps a component when the layout changes', async () => {
      await fields.fixture.whenStable();

      const badge = fields.all('badge')[0];

      fields.host.layout.set('flow');
      await fields.fixture.whenStable();
      fields.host.layout.set('grid');
      await fields.fixture.whenStable();

      expect(fields.all('badge')[0]).toBe(badge);
      expect(Badge.destroyed).toBe(0);
    });
  });
});
