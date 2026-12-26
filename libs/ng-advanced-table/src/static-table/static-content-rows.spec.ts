import { provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { ColumnDef } from '../common/table-features.type';
import type { CellCallback, Task } from '../test-helpers/static-content-host.helper';
import {
  ContentHost,
  Emitter,
  Owner,
  custom,
  doneColumn,
  idColumn,
  owner,
  ownerColumn
} from '../test-helpers/static-content-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';
import { NatStaticBody } from './static-body.component';

const name: CellCallback = ({ row }) => row.original.owner.name;
const tone = { cellTone: (): 'positive' => 'positive' };

describe('FEATURE: Rows with custom NatTable cells', () => {
  let fixture: ComponentFixture<ContentHost>;
  let host: ContentHost;

  const nodes = (id: string): HTMLElement[] => queryAll(fixture, `[data-testid="${id}"]`);
  const cells = (id: string): string[] => nodes(`nat-table-cell-${id}`).map((node) => node.textContent.trim());
  const show = async (...columns: ColumnDef<Task>[]): Promise<void> => {
    host.columns.set(columns);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ContentHost);
    host = fixture.componentInstance;
  });

  afterEach(() => vi.restoreAllMocks());

  describe.each([false, true])('GIVEN: plain and custom columns with immutableRows set to %s', (immutable) => {
    beforeEach(async () => {
      host.immutable.set(immutable);
      // The component keeps the text callback beside it in component rows.
      await show(idColumn, doneColumn, custom(ownerColumn, name), custom({ id: 'button' }, owner));
    });

    describe('WHEN: a record changes in place and is published again', () => {
      it('THEN: plain and custom cells both show it, also when no plain value changed', async () => {
        expect(fixture.debugElement.queryAll(By.directive(NatStaticBody))).toHaveLength(2);
        const [record] = host.rows();

        record.owner.name = 'Amy';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(cells('owner')).toStrictEqual(['Amy', 'Bob']);

        record.done = 9;
        record.owner.name = 'Ada';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(cells('done')).toStrictEqual(['9', '2']);
        expect(cells('owner')).toStrictEqual(['Ada', 'Bob']);
      });
    });

    describe('WHEN: a callback returns a component definition that it cached', () => {
      it('THEN: the component shows a record that changed in place', async () => {
        const definitions = new Map(host.rows().map((row) => [row.id, flexRenderComponent(Owner, { inputs: { owner: row.owner } })]));

        await show(
          idColumn,
          custom(ownerColumn, ({ row }) => definitions.get(row.id))
        );
        const [button] = nodes('owner');

        button.click();
        // The click marks the component, so finish that pass first.
        await fixture.whenStable();
        host.rows()[0].owner.name = 'Amy';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(cells('owner')).toStrictEqual(['Amy/1', 'Bob/0']);
        expect(button.parentElement?.dataset['owner']).toBe('Amy');
        expect(nodes('owner')[0]).toBe(button);
      });
    });

    describe('WHEN: only the callback of the custom column is replaced', () => {
      it('THEN: it renders the new callback', async () => {
        await show(
          idColumn,
          doneColumn,
          custom(ownerColumn, ({ row }) => row.original.owner.name.toUpperCase())
        );
        expect(cells('owner')).toStrictEqual(['ANN', 'BOB']);
      });
    });
  });

  describe('GIVEN: a component after the table that throws once', () => {
    describe.each<{ kind: string; first?: ColumnDef<Task>[]; columns: ColumnDef<Task>[] }>([
      { kind: 'a custom column', columns: [idColumn, custom(ownerColumn, name)] },
      { kind: 'a computed column', columns: [{ id: 'owner', accessorFn: (row): string => row.owner.name }] },
      { kind: 'a custom column with a tone', columns: [idColumn, custom({ ...ownerColumn, meta: tone }, name)] },
      { kind: 'a custom column beside a tone', columns: [{ ...idColumn, meta: tone }, custom(ownerColumn, name)] },
      { kind: 'a custom column that joined later', first: [idColumn], columns: [idColumn, custom(ownerColumn, name)] }
    ])('WHEN: new records reach $kind in the same pass', ({ first, columns }) => {
      it('THEN: the cells already show the new records', async () => {
        if (first) await show(...first);

        await show(...columns);
        host.rows.update((rows) => rows.map((row) => ({ ...row, owner: { name: `${row.owner.name}!` } })));
        let failed = false;

        host.after.set(() => {
          if (failed) return '';

          failed = true;

          throw new Error('after');
        });

        await expect(fixture.whenStable()).rejects.toThrow('after');
        expect(cells('owner')).toStrictEqual(['Ann!', 'Bob!']);
      });
    });
  });

  describe('GIVEN: a component with outputs', () => {
    describe('WHEN: its record is replaced and the listener is later removed', () => {
      it('THEN: only the current listener receives events', async () => {
        const received = vi.fn<(id: string, done: number) => void>();
        const listening = signal(true);

        await show(
          custom(idColumn, ({ row }) => {
            const { done } = row.original;
            const outputs = listening() ? { picked: (id: string): void => received(id, done) } : undefined;

            return flexRenderComponent(Emitter, { inputs: { id: row.original.id }, outputs });
          })
        );
        const [button] = nodes('emitter');

        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 6 }));
        await fixture.whenStable();
        button.click();
        expect(received).toHaveBeenCalledExactlyOnceWith('a', 6);

        listening.set(false);
        await fixture.whenStable();
        button.click();
        expect(nodes('emitter')[0]).toBe(button);
        expect(received).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('GIVEN: a row with plain and custom cells', () => {
    describe('WHEN: one record is replaced', () => {
      it('THEN: it calls each callback once, builds no cells and only touches the cell that changed', async () => {
        const callback = vi.fn(owner);

        await show(idColumn, doneColumn, custom(ownerColumn, callback));
        const [sample] = host.table().table.getRowModel().rows;
        const build = vi.spyOn(Object.getPrototypeOf(sample) as typeof sample, 'getAllCellsByColumnId');
        const changed: Node[] = [];
        const observer = new MutationObserver((records) => changed.push(...records.map((record) => record.target)));

        observer.observe(fixture.nativeElement as HTMLElement, {
          attributes: true,
          characterData: true,
          childList: true,
          subtree: true
        });
        callback.mockClear();
        host.rows.update((rows) => rows.with(0, { ...rows[0], done: 3 }));
        await fixture.whenStable();

        changed.push(...observer.takeRecords().map((record) => record.target));
        observer.disconnect();

        expect(callback).toHaveBeenCalledTimes(2);
        expect(build).not.toHaveBeenCalled();
        expect(changed.map((node) => node.parentElement?.closest('td')?.dataset['columnId'])).toStrictEqual(['done']);
      });
    });
  });
});
