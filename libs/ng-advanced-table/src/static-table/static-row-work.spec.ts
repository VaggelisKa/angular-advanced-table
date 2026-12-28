import { Component, input, provideCheckNoChangesConfig, provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef } from '../common/table-features.type';
import type { Task } from '../test-helpers/static-content-host.helper';
import { ContentHost, custom, doneColumn, idColumn, owner, ownerColumn } from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

@Component({ selector: 'test-quantity', template: '<span data-testid="quantity">{{ value() }}</span>' })
class Quantity {
  public readonly value = input.required<number>();
}

const missing: ColumnDef<Task> = { accessorKey: 'label', header: 'Label' };

describe('FEATURE: The work of rows with component cells', () => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const texts = (id: string): string[] => queryAll(fixture, `[data-testid="${id}"]`).map(({ textContent }) => textContent.trim());

  const setUp = (...providers: ReturnType<typeof provideZonelessChangeDetection>[]): void => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
  };

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a component and a text callback between two plain columns', () => {
    const label = custom({ id: 'label', header: 'Label' }, ({ row }) => `label ${row.original.done}`);

    beforeEach(async () => {
      setUp();
      host.columns.set([idColumn, custom(ownerColumn, owner), label, doneColumn]);
      await fixture.whenStable();
    });

    describe('WHEN: every record is replaced', () => {
      it('THEN: it reads each plain value once', async () => {
        const [row] = host.table().table.getRowModel().rows;
        const read = vi.spyOn(Object.getPrototypeOf(row) as typeof row, 'getValue');

        host.rows.update((records) => records.map((record) => ({ ...record, done: record.done + 10 })));
        await fixture.whenStable();

        expect(texts('nat-table-cell-id')).toStrictEqual(['a', 'b']);
        expect(texts('nat-table-cell-label')).toStrictEqual(['label 11', 'label 12']);
        expect(texts('nat-table-cell-done')).toStrictEqual(['11', '12']);
        expect(read.mock.calls).toStrictEqual([['id'], ['done'], ['id'], ['done']]);
      });
    });

    describe('WHEN: a sort changes the state of a column but not its layout', () => {
      it('THEN: it leaves the attributes of the cells alone', async () => {
        const remove = vi.spyOn(HTMLTableCellElement.prototype, 'removeAttribute');

        host.state.set({ sorting: [{ id: 'done', desc: true }] });
        await fixture.whenStable();

        expect(texts('nat-table-cell-id')).toStrictEqual(['b', 'a']);
        expect(remove).not.toHaveBeenCalledWith('data-nat-row-activation');
      });
    });

    describe('WHEN: a column stops and starts to activate rows', () => {
      it('THEN: only its cells follow', async () => {
        const marked = (): (string | undefined)[] =>
          queryAll(fixture, '[data-nat-row-activation="false"]').map(({ dataset }) => dataset['columnId']);
        const show = async (rowActivation: boolean): Promise<void> => {
          host.columns.update((columns) => columns.with(3, { ...doneColumn, meta: { rowActivation } }));
          await fixture.whenStable();
        };

        await show(false);
        expect(marked()).toStrictEqual(['done', 'done']);

        await show(true);
        expect(marked()).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: an app that checks every binding twice in development', () => {
    describe.each([ownerColumn, missing])(
      'WHEN: a value component is next to the column $accessorKey, which is not text',
      (column) => {
        it('THEN: the rows report no change between the two checks', async () => {
          setUp(provideCheckNoChangesConfig({ exhaustive: true }));
          host.columns.set([{ ...doneColumn, meta: { staticValueComponent: Quantity } }, column]);
          await fixture.whenStable();
          host.rows.update((records) => records.map((record) => ({ ...record, done: record.done + 10 })));
          await fixture.whenStable();

          expect(() => {
            fixture.checkNoChanges();
          }).not.toThrow();
          expect(texts('quantity')).toStrictEqual(['11', '12']);
        });
      }
    );
  });
});
