import { Component, input, signal } from '@angular/core';

import { flexRenderComponent } from '@tanstack/angular-table';

import type { CellContext } from '../common/table-features.type';
import { GridRows } from '../test-helpers/grid-row-host.helper';
import type { Product } from '../test-helpers/static-row-host.helper';
import { queryAll } from '../test-helpers/table-dom.helper';

@Component({ selector: 'test-price-tag', template: `<button data-testid="price-tag" type="button">{{ price() }}</button>` })
class PriceTag {
  public readonly price = input.required<number>();
}

const priceTag = (info: CellContext<Product>): ReturnType<typeof flexRenderComponent> =>
  flexRenderComponent(PriceTag, { inputs: { price: info.getValue<number>() } });

describe('FEATURE: grid rows with content from callbacks', () => {
  describe('GIVEN: a column whose callback returns text', () => {
    describe('WHEN: one record is replaced', () => {
      it('THEN: it only writes to the edited cells', async () => {
        const grid = await GridRows.render();

        await grid.changedBy(() => grid.replaceColumn('price', { cell: (info) => `€ ${info.getValue<number>()}` }));

        const changed = await grid.changedBy(() => grid.host.rows.update((data) => data.with(2, { ...data[2], price: 9, field0: 5 })));

        expect(changed.toSorted()).toStrictEqual(['field0', 'price']);
        expect(grid.texts('price')).toStrictEqual(['€ 0', '€ 1', '€ 9', '€ 3']);
      });
    });

    describe('WHEN: a signal that only some callbacks read changes', () => {
      it('THEN: it updates those rows', async () => {
        const grid = await GridRows.render();
        const rate = signal(1);

        await grid.changedBy(() =>
          grid.replaceColumn('price', {
            cell: (info) => (info.row.index % 2 ? `${info.getValue<number>() * rate()} USD` : `${info.getValue<number>()} EUR`)
          })
        );

        expect(await grid.changedBy(() => rate.set(10))).toStrictEqual(['price', 'price']);
        expect(grid.texts('price')).toStrictEqual(['0 EUR', '10 USD', '2 EUR', '30 USD']);
      });
    });

    describe('WHEN: the callback of the focused cell returns a component, nothing, and text again', () => {
      it('THEN: the cell and its neighbors keep their elements and the focus', async () => {
        const grid = await GridRows.render();
        const mode = signal<'text' | 'component' | 'nothing'>('text');
        const render = {
          text: (info: CellContext<Product>): string => `€ ${info.getValue<number>()}`,
          component: priceTag,
          nothing: (): null => null
        };

        await grid.changedBy(() => grid.replaceColumn('price', { cell: (info) => render[mode()](info) }));
        const mounted = [...grid.cells('price'), ...grid.cells('field0')];
        const [, cell] = grid.cells('price');

        cell.focus();

        for (const [next, text, tags] of [
          ['component', '1', 4],
          ['nothing', '', 0],
          ['text', '€ 1', 0]
        ] as const) {
          mode.set(next);
          await grid.fixture.whenStable();

          expect(cell.textContent.trim()).toBe(text);
          expect(queryAll(grid.fixture, '[data-testid="price-tag"]')).toHaveLength(tags);
          expect([...grid.cells('price'), ...grid.cells('field0')]).toStrictEqual(mounted);
          expect(document.activeElement).toBe(cell);
        }
      });
    });

    describe('WHEN: the column gets a component instead, and text again', () => {
      it('THEN: later edits show in both', async () => {
        const grid = await GridRows.render();
        const edit = async (price: number): Promise<string[]> => {
          await grid.changedBy(() => grid.host.rows.update((data) => data.with(0, { ...data[0], price })));

          return grid.texts('price');
        };

        await grid.changedBy(() => grid.replaceColumn('price', { cell: priceTag }));
        expect(await edit(5)).toStrictEqual(['5', '1', '2', '3']);

        await grid.changedBy(() => grid.replaceColumn('price', { cell: (info) => `€ ${info.getValue<number>()}` }));
        expect(await edit(6)).toStrictEqual(['€ 6', '€ 1', '€ 2', '€ 3']);
        expect(queryAll(grid.fixture, '[data-testid="price-tag"]')).toStrictEqual([]);
      });
    });
  });

  describe('GIVEN: a focused cell with plain text', () => {
    describe('WHEN: its column gets a projected editor and loses it', () => {
      it('THEN: it stays the same focused element', async () => {
        const grid = await GridRows.render();
        const [, cell] = grid.cells('price');

        cell.focus();
        await grid.changedBy(() => grid.host.editor.set(true));

        expect(queryAll(grid.fixture, '[data-testid="price-editor"]')).toHaveLength(4);
        expect(document.activeElement).toBe(cell);

        await grid.changedBy(() => grid.host.editor.set(false));

        expect(grid.texts('price')).toStrictEqual(['0', '1', '2', '3']);
        expect(grid.cells('price')[1]).toBe(cell);
        expect(document.activeElement).toBe(cell);
      });
    });
  });
});
