import { provideZonelessChangeDetection } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { vi } from 'vitest';

import type { ColumnDef } from '../common/table-features.type';
import { PlainTableHost, amountColumn, categoryColumn, idColumn } from '../test-helpers/plain-table-host.helper';
import type { Item } from '../test-helpers/plain-table-host.helper';
import { queryRequired } from '../test-helpers/table-dom.helper';

/** jsdom has no layout, so the width that the browser would choose comes from the header's inline style. */
const withWidth = (column: ColumnDef<Item>, headerSize: string): ColumnDef<Item> => ({
  ...column,
  meta: { ...column.meta, headerSize }
});

describe('FEATURE: Offsets of pinned columns whose width the browser chooses', () => {
  let fixture: ComponentFixture<PlainTableHost>;
  let host: PlainTableHost;
  let resizes: Map<Element, () => void>;

  const header = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-header-${id}"]`);
  const cell = (id: string): HTMLElement => queryRequired(fixture, `[data-testid="nat-table-cell-${id}"]`);
  const insets = (id: string, side: 'start' | 'end'): string[] =>
    [header(id), cell(id)].map(({ style }) => style.getPropertyValue(`inset-inline-${side}`));
  const measuredHeaders = (): string[] => ['id', 'amount', 'category'].filter((id) => resizes.has(header(id)));

  beforeEach(() => {
    resizes = new Map();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private readonly targets = new Set<Element>();

        public constructor(private readonly callback: ResizeObserverCallback) {}

        public observe(target: Element): void {
          this.targets.add(target);
          resizes.set(target, () => this.callback([{ target } as ResizeObserverEntry], this));
        }

        public unobserve(target: Element): void {
          this.targets.delete(target);
          resizes.delete(target);
        }

        public disconnect(): void {
          for (const target of this.targets) this.unobserve(target);
        }
      }
    );

    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(PlainTableHost);
    host = fixture.componentInstance;
    host.columns.set([withWidth(idColumn, '75px'), withWidth(amountColumn, '60.5px'), withWidth(categoryColumn, '90px')]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('GIVEN: several columns pinned to one side', () => {
    describe('WHEN: the table renders', () => {
      it('THEN: each column pinned to the start sticks where the one before it ends', async () => {
        host.state.set({ columnPinning: { start: ['id', 'amount', 'category'], end: [] } });
        await fixture.whenStable();

        expect(insets('id', 'start')).toStrictEqual(['0px', '0px']);
        expect(insets('amount', 'start')).toStrictEqual(['75px', '75px']);
        expect(insets('category', 'start')).toStrictEqual(['135.5px', '135.5px']);
      });

      it('THEN: each column pinned to the end sticks where the one after it starts', async () => {
        host.state.set({ columnPinning: { start: [], end: ['id', 'amount', 'category'] } });
        await fixture.whenStable();

        expect(insets('category', 'end')).toStrictEqual(['0px', '0px']);
        expect(insets('amount', 'end')).toStrictEqual(['90px', '90px']);
        expect(insets('id', 'end')).toStrictEqual(['150.5px', '150.5px']);
      });
    });

    describe('WHEN: the browser gives the first column another width', () => {
      it('THEN: the next column follows', async () => {
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();

        header('id').style.width = '120px';
        resizes.get(header('id'))?.();
        await fixture.whenStable();

        expect(insets('amount', 'start')).toStrictEqual(['120px', '120px']);
      });
    });

    describe('WHEN: the columns move under a group header', () => {
      it('THEN: it follows the new header cells', async () => {
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();

        const before = header('id');
        const [first, ...rest] = host.columns();

        host.columns.set([{ id: 'group', header: 'Group', columns: [first] }, ...rest]);
        await fixture.whenStable();

        expect(header('id')).not.toBe(before);
        expect(resizes.has(before)).toBe(false);

        header('id').style.width = '120px';
        resizes.get(header('id'))?.();
        await fixture.whenStable();

        expect(insets('amount', 'start')).toStrictEqual(['120px', '120px']);
      });
    });

    describe('WHEN: a cell contains a table with the same column id', () => {
      it('THEN: that table does not move the columns', async () => {
        await fixture.whenStable();

        const inner = document.createElement('table');
        const innerHeader = document.createElement('th');

        innerHeader.dataset['columnId'] = 'id';
        innerHeader.style.width = '20px';
        inner.createTHead().insertRow().append(innerHeader);
        cell('category').append(inner);
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();

        expect(innerHeader.isConnected).toBe(true);
        expect(insets('amount', 'start')).toStrictEqual(['75px', '75px']);
      });
    });

    describe('WHEN: the table is hidden', () => {
      it('THEN: the offsets stay', async () => {
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();

        header('id').style.width = 'auto';
        resizes.get(header('id'))?.();
        await fixture.whenStable();

        expect(insets('amount', 'start')).toStrictEqual(['75px', '75px']);
      });
    });
  });

  describe('GIVEN: a table that measures only what it needs', () => {
    describe('WHEN: the pinned columns change', () => {
      it('THEN: it watches the columns that offset another one, until the table is gone', async () => {
        host.state.set({ columnPinning: { start: ['id'], end: ['category'] } });
        await fixture.whenStable();

        expect(measuredHeaders()).toStrictEqual([]);

        host.state.set({ columnPinning: { start: ['id', 'amount'], end: ['category'] } });
        await fixture.whenStable();

        expect(measuredHeaders()).toStrictEqual(['id']);

        host.state.set({ columnPinning: { start: ['id'], end: ['amount', 'category'] } });
        await fixture.whenStable();

        expect(measuredHeaders()).toStrictEqual(['category']);

        host.mounted.set(false);
        await fixture.whenStable();

        expect(resizes.size).toBe(0);
      });
    });

    describe('WHEN: the columns have fixed widths', () => {
      it('THEN: it uses those and watches no header', async () => {
        host.sizing.set('fixed');
        host.state.set({ columnPinning: { start: ['id', 'amount'], end: [] } });
        await fixture.whenStable();

        expect(insets('amount', 'start')).toStrictEqual(['150px', '150px']);
        expect(measuredHeaders()).toStrictEqual([]);
      });
    });
  });
});
