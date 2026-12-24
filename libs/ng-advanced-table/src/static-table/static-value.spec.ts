import {
  Component,
  DestroyRef,
  computed,
  getDebugNode,
  inject,
  input,
  provideZonelessChangeDetection,
  signal,
  viewChild
} from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import type { ColumnDef, Row } from '../common/table-features.type';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatStaticBody } from './static-body.component';
import { NatTable } from './static-table';
import { NatStaticValue } from './static-value.directive';

type Product = { id: string; amount: number; [field: string]: unknown };

const counts = { created: 0, destroyed: 0, writes: 0, checks: 0, calculations: 0 };
const format = (amount: number): string => (amount / 100).toFixed(2);

@Component({
  selector: 'test-amount',
  template: '<span data-testid="amount">{{ render() }}</span>'
})
class Amount {
  public readonly value = input.required<number, number>({
    transform: (value): number => {
      counts.writes++;

      return value;
    }
  });

  private readonly formatted = computed(() => {
    counts.calculations++;

    return format(this.value());
  });

  public constructor() {
    counts.created++;
    inject(DestroyRef).onDestroy(() => {
      counts.destroyed++;
    });
  }

  public render(): string {
    counts.checks++;

    return this.formatted();
  }
}

const makeFields = (size: number): string[] => ['amount', ...Array.from({ length: size - 2 }, (_, i) => `field${i}`)];

@Component({
  selector: 'test-value-host',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface columnSizingMode="fixed">
      <nat-table [columns]="columns()" [data]="rows()" [immutableRows]="immutable()" accessibleName="Products" />
    </nat-table-surface>
  `
})
class ValueHost {
  public readonly immutable = signal(true);
  public readonly renderer = viewChild.required<NatTable<Product>>(NatTable);
  public readonly rows = signal<Product[]>([]);
  public readonly columns = signal<ColumnDef<Product>[]>([]);
}

describe('FEATURE: value-only components in a static table', () => {
  let fixture: ComponentFixture<ValueHost>;
  let host: ValueHost;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(ValueHost);
    host = fixture.componentInstance;
    Object.assign(counts, { created: 0, destroyed: 0, writes: 0, checks: 0, calculations: 0 });
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a table with direct accessors', () => {
    describe('WHEN: a mutable getter and its column position change', () => {
      it('THEN: it reads the getter once per published record and invalidates the compared values on reordering', async () => {
        const source = signal(10);
        const read = vi.fn(() => source());
        const amount = { accessorKey: 'amount', header: 'Amount', meta: { staticValueComponent: Amount } };
        const detail = { accessorKey: 'detail', header: 'Detail' };

        host.immutable.set(false);
        host.columns.set([amount, detail]);
        host.rows.set([
          {
            id: 'a',
            get amount(): number {
              return read();
            },
            detail: 'unchanged'
          }
        ]);
        await fixture.whenStable();
        const [node] = queryAll(fixture, '[data-testid="amount"]');

        expect(node.textContent).toBe('0.10');
        expect(read).toHaveBeenCalledTimes(1);
        source.set(40);
        host.rows.update((records) => [...records]);
        await fixture.whenStable();
        expect(node.textContent).toBe('0.40');
        expect(read).toHaveBeenCalledTimes(2);
        host.columns.set([detail, amount]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="amount"]')[0]).toBe(node);
        expect(node.textContent).toBe('0.40');
        host.immutable.set(true);
        await fixture.whenStable();
        source.set(60);
        host.immutable.set(false);
        host.rows.update((records) => [...records]);
        await fixture.whenStable();
        expect(node.textContent).toBe('0.60');
        expect(queryAll(fixture, '[data-testid="nat-table-cell-detail"]')[0].textContent).toBe('unchanged');
      });
    });

    describe('WHEN: mutable components receive equal copies and in-place edits', () => {
      it('THEN: it invalidates only the changed row while keeping the current record and sibling state', async () => {
        host.immutable.set(false);
        host.columns.set([
          { accessorKey: 'amount', header: 'Amount', meta: { staticValueComponent: Amount } },
          { accessorKey: 'detail', header: 'Detail' }
        ]);
        const first = { id: 'a', amount: 10, detail: 'old' };
        const other = { id: 'b', amount: 20, detail: 'unchanged' };

        host.rows.set([first, other]);
        await fixture.whenStable();
        const [a, b] = queryAll(fixture, '[data-testid="nat-table-row"]');
        const record = (node: HTMLElement): unknown => getDebugNode(node)?.injector.get(NatStaticBody).record();
        const initial = record(a);
        const unchanged = record(b);
        const replacement = { ...first };

        expect(initial).toBeDefined();
        host.rows.set([replacement, other]);
        await fixture.whenStable();
        expect(record(a)).toBe(initial);
        expect(host.renderer().table.getRow('a').original).toBe(replacement);
        replacement.amount = 40;
        host.rows.set([other, replacement]);
        await fixture.whenStable();
        expect(record(a)).not.toBe(initial);
        expect(record(b)).toBe(unchanged);
        expect(queryAll(fixture, '[data-testid="amount"]').map((node) => node.textContent)).toStrictEqual(['0.20', '0.40']);
        replacement.detail = 'new';
        host.rows.set([other, replacement]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-cell-detail"]')[1].textContent).toBe('new');
        expect(counts).toStrictEqual({ created: 2, destroyed: 0, writes: 3, checks: 3, calculations: 3 });
      });
    });

    describe('WHEN: a plain table gains its first value column and later remounts', () => {
      it('THEN: it updates the mounted rows live and skips unchanged reads again after repopulating', async () => {
        const plain = { accessorKey: 'amount', header: 'Amount' };
        const records = [{ id: 'a', amount: 10 }];

        host.columns.set([plain]);
        host.rows.set(records);
        await fixture.whenStable();
        const [row] = queryAll(fixture, '[data-testid="nat-table-row"]');

        host.columns.set([{ ...plain, meta: { staticValueComponent: Amount } }]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="nat-table-row"]')[0]).toBe(row);
        expect(queryAll(fixture, '[data-testid="amount"]')[0].textContent).toBe('0.10');
        host.rows.set([]);
        await fixture.whenStable();
        expect(counts.destroyed).toBe(1);
        host.rows.set(records);
        await fixture.whenStable();
        const sample = host.renderer().table.getRowModel().rows[0];
        const reads = vi.spyOn(Object.getPrototypeOf(sample) as Row<Product>, 'getValue');

        host.rows.set([...records]);
        await fixture.whenStable();
        expect(reads).not.toHaveBeenCalled();
        expect(counts).toStrictEqual({ created: 2, destroyed: 1, writes: 2, checks: 2, calculations: 2 });
      });
    });

    describe('WHEN: a plain column changes without any value components', () => {
      it('THEN: it bypasses the component row bindings', async () => {
        const bindings = vi.spyOn(NatStaticBody.prototype, 'bind');

        host.columns.set([{ accessorKey: 'amount', header: 'Amount' }]);
        host.rows.set([{ id: 'a', amount: 10 }]);
        await fixture.whenStable();
        host.rows.set([{ id: 'a', amount: 12 }]);
        await fixture.whenStable();

        expect(queryAll(fixture, '[data-testid="nat-table-cell-amount"]')[0].textContent.trim()).toBe('12');
        expect(bindings).not.toHaveBeenCalled();
      });
    });

    describe.each([true, false])('WHEN: a field needs non-primitive formatting with immutableRows set to %s', (immutable) => {
      it('THEN: it keeps the formatter live without rewriting the unchanged input', async () => {
        let label = 'first';

        host.immutable.set(immutable);
        host.columns.set([
          { accessorKey: 'amount', header: 'Amount', meta: { staticValueComponent: Amount } },
          { accessorKey: 'detail', header: 'Detail' }
        ]);
        const plain = { id: 'a', amount: 10, detail: 'plain' };

        host.rows.set([plain]);
        await fixture.whenStable();
        host.rows.set([{ ...plain, detail: { toString: (): string => label } }]);
        await fixture.whenStable();
        const detail = (): string => queryAll(fixture, '[data-testid="nat-table-cell-detail"]')[0].textContent.trim();

        expect(detail()).toBe('first');
        label = 'second';
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(detail()).toBe('second');
        host.rows.set([plain]);
        await fixture.whenStable();
        expect(detail()).toBe('plain');
        expect(counts).toStrictEqual({ created: 1, destroyed: 0, writes: 1, checks: 1, calculations: 1 });
      });
    });
  });

  describe.each([
    { rows: 200, columns: 10, components: 2, lastWrites: 0 },
    { rows: 100, columns: 8, components: 7, lastWrites: 1 }
  ])('GIVEN: $rows rows of $columns fields with $components component cells each', ({ rows, columns, components, lastWrites }) => {
    describe('WHEN: the table receives successive immutable data updates', () => {
      it('THEN: it writes and checks only changed values and disposes each instance once', { timeout: 20_000 }, async () => {
        const fields = makeFields(columns);
        const bound = fields.slice(0, components);
        const total = rows * components;
        const changes = vi.spyOn(NatStaticValue.prototype, 'ngOnChanges');

        host.columns.set(
          ['id', ...fields].map((accessorKey) => ({
            accessorKey,
            header: accessorKey,
            size: 132,
            meta: { rowHeader: accessorKey === 'id', staticValueComponent: bound.includes(accessorKey) ? Amount : undefined }
          }))
        );
        host.rows.set(
          Array.from({ length: rows }, (_, i) => ({
            ...Object.fromEntries(fields.map((key, j) => [key, i * columns + j])),
            id: String(i),
            amount: i * columns
          }))
        );
        await fixture.whenStable();

        const displayed = (): string[] => queryAll(fixture, '[data-testid="amount"]').map((node) => node.textContent);
        const expected = (): string[] => host.rows().flatMap((record) => bound.map((key) => format(Number(record[key]))));

        expect(displayed()).toStrictEqual(expected());
        expect(counts).toStrictEqual({ created: total, destroyed: 0, writes: total, checks: total, calculations: total });
        expect(changes).toHaveBeenCalledTimes(total);

        const built = vi.fn();
        const sample = host.renderer().table.getRowModel().rows[0];
        const reads = vi.spyOn(Object.getPrototypeOf(sample) as Row<Product>, 'getValue');

        const { _cellInstanceInitFns: initializers } = host.renderer().table;

        initializers.push(built);

        const update = async (records: Product[], changed: number, replacements = changed): Promise<void> => {
          counts.checks = 0;
          counts.calculations = 0;
          counts.writes = 0;
          changes.mockClear();
          reads.mockClear();
          host.rows.set(records);
          await fixture.whenStable();

          expect(counts).toStrictEqual({ created: total, destroyed: 0, writes: changed, checks: changed, calculations: changed });
          expect(changes).toHaveBeenCalledTimes(changed);
          expect(reads).toHaveBeenCalledTimes(replacements * columns);
          expect(built).not.toHaveBeenCalled();
          expect(displayed()).toStrictEqual(expected());
        };

        const edit = (record: Product): Product => ({ ...record, amount: record.amount + 1 });
        const one = async (): Promise<void> => update(host.rows().with(0, edit(host.rows()[0])), 1);

        for (let i = 0; i < 9; i++) await one();
        const last = fields[fields.length - 1];

        await update(host.rows().with(0, { ...host.rows()[0], [last]: -1 }), lastWrites, 1);
        const [cell] = queryAll(fixture, `[data-testid="nat-table-cell-${last}"]`);

        expect(cell.textContent.trim()).toBe(lastWrites ? format(-1) : '-1');
        await update([...host.rows()], 0);
        await update(
          host.rows().map((record) => ({ ...record })),
          0,
          rows
        );
        await update(
          host.rows().map((record, i) => (i % 10 === 0 ? edit(record) : record)),
          rows / 10
        );
        await update(host.rows().map(edit), rows);
        await update(host.rows().toReversed(), 0);
        await one();

        const previous = host.rows();

        host.rows.set([]);
        await fixture.whenStable();
        expect(displayed()).toStrictEqual([]);
        expect(counts.destroyed).toBe(total);

        host.rows.set(previous);
        await fixture.whenStable();
        expect(displayed()).toStrictEqual(expected());
        expect(counts.created).toBe(total * 2);
        fixture.destroy();
        expect(counts.destroyed).toBe(counts.created);
      });
    });
  });
});
