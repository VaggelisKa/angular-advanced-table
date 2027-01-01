import { signal } from '@angular/core';

import { vi } from 'vitest';

import type { CellContext } from '../common/table-features.type';
import type { ListFields, Order } from '../test-helpers/list-fields-host.helper';
import { createListFields } from '../test-helpers/list-fields-host.helper';

describe('FEATURE: text in the fields of a list', () => {
  let fields: ListFields;

  beforeEach(() => {
    fields = createListFields();
  });

  describe('GIVEN: a column without a cell callback', () => {
    it.each([
      ['a string', 'one', ' one '],
      ['an empty string', '', '  '],
      ['zero', 0, ' 0 '],
      ['false', false, ' false '],
      ['a bigint', 5n, ' 5 '],
      ['null', null, ''],
      ['undefined', undefined, ''],
      ['a list', [1, 2], ' 1,2 '],
      ['an object with a text of its own', { toString: (): string => 'own' }, ' own '],
      ['an object without a text', Object.create(null), ''],
      ['an object whose text is an object', { toString: (): object => ({}) }, ' [object Object] ']
    ])('THEN: it shows %s', async (_, status, expected) => {
      fields.setStatus(status);
      await fields.fixture.whenStable();

      expect(fields.value().textContent).toBe(expected);
      expect(fields.value().childElementCount).toBe(0);
    });

    it('THEN: it follows the data and keeps the element', async () => {
      await fields.fixture.whenStable();

      const shown = fields.value();

      fields.setStatus('new', null);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['new', '']);
      expect(fields.value()).toBe(shown);
    });
  });

  describe('GIVEN: a cell callback that returns text', () => {
    const suffix = signal('!');
    const cell = vi.fn(({ getValue }: CellContext<Order>) => `${String(getValue())}${suffix()}`);

    beforeEach(async () => {
      suffix.set('!');
      cell.mockClear();
      fields.host.status.set({ cell });
      await fields.fixture.whenStable();
    });

    it('THEN: it calls it once for each record', () => {
      expect(fields.texts()).toStrictEqual(['one!', 'two!']);
      expect(cell).toHaveBeenCalledTimes(2);
    });

    it('THEN: it follows a signal that the callback reads', async () => {
      suffix.set('?');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['one?', 'two?']);
      expect(cell).toHaveBeenCalledTimes(4);
    });

    it('THEN: it does not call it for the old record when the data and a signal change together', async () => {
      cell.mockClear();
      suffix.set('?');
      fields.setStatus('three', 'four');
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['three?', 'four?']);
      expect(cell.mock.calls.map(([{ row }]) => row.original.status)).toStrictEqual(['three', 'four']);
    });

    it('THEN: it does not call it while the column is hidden', async () => {
      fields.host.shown.set(false);
      await fields.fixture.whenStable();
      cell.mockClear();
      suffix.set('?');
      fields.setStatus('three', 'four');
      await fields.fixture.whenStable();

      expect(cell).not.toHaveBeenCalled();

      fields.host.shown.set(true);
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['three?', 'four?']);
    });

    it('THEN: it takes over a replaced callback', async () => {
      fields.host.status.set({ cell: () => 'replaced' });
      await fields.fixture.whenStable();

      expect(fields.texts()).toStrictEqual(['replaced', 'replaced']);
    });

    it.each([
      ['null', null, ''],
      ['undefined', undefined, ''],
      ['an empty string', '', '  '],
      ['zero', 0, ' 0 ']
    ])('THEN: it shows %s', async (_, content, expected) => {
      fields.host.status.set({ cell: () => content });
      await fields.fixture.whenStable();

      expect(fields.value().textContent).toBe(expected);
    });
  });

  describe('GIVEN: a header callback', () => {
    it('THEN: it renders the label for each item and follows its signals', async () => {
      const heading = signal('Heading');

      fields.host.status.set({ header: () => heading() });
      await fields.fixture.whenStable();

      expect([fields.label('status', 0), fields.label('status', 1)].map(({ textContent }) => textContent)).toStrictEqual([
        ' Heading ',
        ' Heading '
      ]);

      heading.set('Changed');
      await fields.fixture.whenStable();

      expect(fields.label('status', 1).textContent).toBe(' Changed ');
    });
  });
});
