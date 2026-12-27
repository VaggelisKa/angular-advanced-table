import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, Injected, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

const records = Array.from({ length: 65 }, (_, done) => ({ id: `row-${done}`, done, owner: { name: `n${done}` } }));

describe('FEATURE: Keeping component cells through row and column changes', () => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
  const publish = async (rows: Task[]): Promise<void> => {
    host.rows.set(rows);
    await fixture.whenStable();
  };
  const checkContexts = (): void => {
    expect(nodes('injected').map(({ textContent }) => textContent)).toStrictEqual(
      host.rows().map(({ done }, index) => `${done}/${index}/done`)
    );
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
    host.rows.set(records);
  });

  describe.each([false, true])('GIVEN: a table that starts with plain rows set to %s', (plain) => {
    describe('WHEN: rows disappear and return around a retained row', () => {
      it('THEN: surviving cells keep their injected contexts', async () => {
        if (plain) await fixture.whenStable();

        const injected = custom(doneColumn, () => Injected);

        host.columns.set([idColumn, injected, custom(ownerColumn, owner)]);
        await fixture.whenStable();
        checkContexts();

        const retained = nodes('injected')[0];

        for (const count of [64, 33, 32, 33, 64, 65, 1]) {
          await publish(records.slice(0, count).toReversed());
          checkContexts();
          expect(nodes('injected').at(-1)).toBe(retained);
        }

        host.state.set({ columnVisibility: { owner: false }, columnOrder: ['done', 'id', 'owner'] });
        await publish(records.toReversed());
        expect(nodes('owner')).toHaveLength(0);
        expect(nodes('injected').at(-1)).toBe(retained);
        checkContexts();

        host.state.set({ columnVisibility: { owner: true } });
        await publish(records.map((row) => ({ ...row, done: row.done + 1 })));
        expect(nodes('injected')[0]).toBe(retained);
        expect(nodes('owner')).toHaveLength(records.length);
        checkContexts();
      });
    });
  });

  describe('GIVEN: a callback that can return a component or text', () => {
    describe('WHEN: a signal changes repeatedly in later rows', () => {
      it('THEN: text rows that switch back and forth keep the right row context', async () => {
        const expanded = signal(false);

        host.columns.set([idColumn, custom(doneColumn, ({ row }) => (row.index >= 5 && expanded() ? Injected : row.original.done))]);
        await fixture.whenStable();

        const toggle = async (value: boolean): Promise<void> => {
          expanded.set(value);
          await fixture.whenStable();
          expect(nodes('injected')).toHaveLength(value ? records.length - 5 : 0);
          expect(nodes('nat-table-cell-done')[records.length - 1].textContent).toBe(value ? '64/64/done' : '64');
        };

        await toggle(true);

        for (let i = 0; i < 3; i++) {
          await toggle(false);
          await toggle(true);
        }

        await publish(records.slice(0, 3));
        expect(nodes('injected')).toHaveLength(0);
      });
    });
  });

  describe('GIVEN: a callback that fails in the first pass', () => {
    describe('WHEN: the table receives new records after the interrupted pass', () => {
      it('THEN: cells before and after the failure show the current row', async () => {
        let failing = true;

        host.columns.set([
          idColumn,
          custom(doneColumn, ({ row }) => {
            if (failing && row.index === 10) throw new Error('row failure');

            return Injected;
          })
        ]);
        await expect(fixture.whenStable()).rejects.toThrow('row failure');
        failing = false;
        await publish(records.toReversed());
        checkContexts();
        await publish(records.slice(32));
        checkContexts();
        await publish(records);
        checkContexts();
      });
    });
  });
});
