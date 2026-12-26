import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Product } from '../test-helpers/static-row-host.helper';
import { StaticRowHost, fields, products } from '../test-helpers/static-row-host.helper';

const cellsOf = (row: HTMLElement): HTMLElement[] => [...row.querySelectorAll<HTMLElement>('[data-testid^="nat-table-cell-"]')];

const expectSameCells = (cells: HTMLElement[], previous: HTMLElement[]): void => {
  expect(cells).toHaveLength(previous.length);
  expect(cells.every((cell, index) => cell === previous[index])).toBe(true);
};

describe('FEATURE: static row recovery after an interrupted field read', () => {
  describe.each([
    [false, 'fixed'],
    [true, 'fixed'],
    [false, 'fill'],
    [true, 'fill']
  ] as const)('GIVEN: keyed text rows with immutableRows=%s and %s widths', (immutable, sizing) => {
    describe('WHEN: a replacement changes the price but its final field throws', () => {
      it('THEN: it restores the original cells and keeps later values and activations current', async () => {
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
        const fixture = TestBed.createComponent(StaticRowHost);
        const host = fixture.componentInstance;
        const [original, neighbor] = products(2);
        const rows = (): HTMLElement[] => [
          ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-testid="nat-table-row"]')
        ];

        host.immutable.set(immutable);
        host.sizing.set(sizing);
        host.rows.set([original, neighbor]);
        await fixture.whenStable();

        const mounted = rows();
        const untouched = cellsOf(mounted[1]);
        const verify = (record: Product): HTMLElement[] => {
          const current = rows();
          const model = host.renderer().table.getCoreRowModel().rows;

          expect(current).toHaveLength(2);
          expectSameCells(cellsOf(current[1]), untouched);

          for (const [index, product] of [record, neighbor].entries()) {
            const cells = cellsOf(current[index]);

            expect(current[index]).toBe(mounted[index]);
            expect(cells.map((cell) => cell.textContent.trim())).toStrictEqual(fields.map((id) => String(product[id] ?? '')));
            expect(model[index].original).toBe(product);
            expect(fields.map((id) => model[index].getValue(id))).toStrictEqual(fields.map((id) => product[id]));
          }

          host.activated = undefined;
          current[0].click();
          expect(host.activated).toBe(record);

          return cellsOf(current[0]);
        };
        const publish = async (record: Product): Promise<HTMLElement[]> => {
          host.rows.set([record, neighbor]);
          await fixture.whenStable();

          return verify(record);
        };

        const initial = verify(original);
        const reads: string[] = [];
        const interrupted = {
          ...original,
          get price(): number {
            reads.push('price');

            return 25;
          },
          get field9(): number {
            reads.push('field9');

            throw new Error('Failed to read the final field');
          }
        };

        host.rows.set([interrupted, neighbor]);
        expect(() => fixture.detectChanges()).toThrow('Failed to read the final field');
        expect(reads).toStrictEqual(['price', 'field9']);

        expectSameCells(await publish(original), initial);
        const replacement = { ...original, price: 42, field9: 99 };

        expectSameCells(await publish(replacement), initial);
        expectSameCells(await publish({ ...replacement }), initial);
        await publish({ ...replacement, field9: null });
        const restored = await publish(replacement);

        expectSameCells(await publish({ ...replacement, price: 57 }), restored);
      });
    });
  });
});
