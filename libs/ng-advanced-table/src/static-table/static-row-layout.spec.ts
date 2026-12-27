import { Component, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { StaticRowHost } from '../test-helpers/static-row-host.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';

@Component({ selector: 'test-price-editor', host: { 'data-testid': 'editor' }, template: '<input aria-label="Price" />' })
class PriceEditor {}

describe('FEATURE: Static row layout', () => {
  let fixture: ComponentFixture<StaticRowHost>;
  let host: StaticRowHost;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(StaticRowHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe('GIVEN: a component in a fixed-width column', () => {
    describe('WHEN: the column is pinned and unpinned', () => {
      it('THEN: only the pinned cell keeps a second scroll container around the clipped content', async () => {
        host.columns.set([{ accessorKey: 'id' }, { accessorKey: 'price', size: 132, cell: (): typeof PriceEditor => PriceEditor }]);
        await fixture.whenStable();
        const editor = queryRequired(fixture, '[data-testid="editor"]');
        const wrapper = editor.parentElement;

        if (!wrapper) throw new Error('Expected the content wrapper.');

        const checkClipping = async (end: string[], overflow: string): Promise<void> => {
          host.state.set({ columnPinning: { start: [], end } });
          await fixture.whenStable();
          const cell = queryRequired(fixture, '[data-testid="nat-table-cell-price"]');

          expect(cell.contains(editor)).toBe(true);
          expect(getComputedStyle(cell).overflow).toBe(overflow);
          expect(getComputedStyle(wrapper).overflow).toBe('hidden');
        };

        await checkClipping([], 'visible');
        await checkClipping(['price'], 'hidden');
        await checkClipping([], 'visible');
      });
    });
  });

  describe('GIVEN: a static table with immutable records', () => {
    describe('WHEN: rendering plain cells', () => {
      it('THEN: it loads the shared layout and static dividers without grid interaction styles', () => {
        const styles = Array.from(document.styleSheets)
          .flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText))
          .join('\n');

        expect(styles).toContain('--nat-table-pinned-edge-shadow-size');
        expect(styles).toContain('--nat-table-group-last-row-border-width');
        expect(styles).not.toContain('--nat-table-z-index-resize-handle');
        expect(styles).not.toContain('--nat-table-z-index-drag-preview');
        expect(styles).not.toContain('--nat-table-z-index-focus-cell');
        expect(styles).not.toContain('--sys-nat-table-virtual-row-height');
        expect(styles).not.toContain('--nat-table-header-background-hover');
      });
    });

    describe('WHEN: a column gains or loses a minimum without changing the record or column array', () => {
      it('THEN: it switches skipped cells between bounded and plain layout', async () => {
        const bounded = signal(true);
        const firstPrice = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-cell-price"]');

        host.columns.set([
          {
            accessorKey: 'price',
            size: 132,
            get minSize(): number | undefined {
              return bounded() ? 90 : undefined;
            }
          }
        ]);
        await fixture.whenStable();
        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(firstPrice().style.minWidth).toBe('90px');

        bounded.set(false);
        await fixture.whenStable();
        expect(firstPrice().hasAttribute('style')).toBe(false);

        bounded.set(true);
        await fixture.whenStable();
        expect(firstPrice().style.minWidth).toBe('90px');
      });
    });

    describe('WHEN: a skipped row gains and loses a pinned column', () => {
      it('THEN: it adds and removes the sticky layout of the row header without replacing the record', async () => {
        const header = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-cell-id"]');

        host.rows.update((rows) => [...rows]);
        await fixture.whenStable();
        expect(header().classList.contains('is-plain')).toBe(true);

        host.state.set({ columnPinning: { start: ['id'], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-pinned-left')).toBe(true);
        expect(header().style.insetInlineStart).toBe('0px');

        host.state.set({ columnPinning: { start: [], end: [] } });
        await fixture.whenStable();
        expect(header().classList.contains('is-pinned-left')).toBe(false);
        expect(header().hasAttribute('style')).toBe(false);
      });
    });
  });
});
