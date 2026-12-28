import type { DebugElement } from '@angular/core';
import { Component, getDebugNode, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { TableColumnRenderState } from '../common/column-render.type';
import type { ColumnDef } from '../common/table-features.type';
import type { NatTableUserState } from '../common/table-state.type';
import { NatTableState } from '../domain-logic/table.state';
import { queryAll } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableBodyCellLayout } from '../ui/table-layout.directive';
import { NatTable } from './static-table';

type Row = Record<string, string>;

const fields = (count: number): ColumnDef<Row>[] =>
  Array.from({ length: count }, (_, index) => ({
    accessorKey: `c${index}`,
    header: `Field ${index}`,
    size: 100 + index,
    meta: { rowHeader: index === 0 }
  }));

const records = (height: number, width: number): Row[] =>
  Array.from({ length: height }, (_row, row) =>
    Object.fromEntries(Array.from({ length: width }, (_, index) => [`c${index}`, `${row}-${index}`]))
  );

@Component({
  selector: 'test-column-layout',
  imports: [NatTable, TestTableSurface],
  template: `
    <nat-table-surface [columnSizingMode]="mode()" [direction]="direction()" [state]="state()">
      <nat-table [columns]="columns()" [data]="rows" accessibleName="Layout" (rowActivate)="activate()" />
    </nat-table-surface>
  `
})
class LayoutHost {
  public readonly activate = vi.fn();
  public readonly direction = signal<'ltr' | 'rtl'>('ltr');
  public readonly mode = signal<'fill' | 'fixed'>('fixed');
  public readonly columns = signal(fields(6));
  public readonly state = signal<Partial<NatTableUserState>>({});
  public rows = records(2, 6);
}

describe('FEATURE: Static table column layout', () => {
  let fixture: ComponentFixture<LayoutHost>;
  let host: LayoutHost;

  const region = (): DebugElement => fixture.debugElement.query(By.css('[data-testid="nat-table-static-region"]'));
  const byId = (id: string): HTMLElement => region().query(By.css(`[data-testid="${id}"]`)).nativeElement as HTMLElement;
  const columns = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-col"]');
  const cell = (id: string): HTMLElement => byId(`nat-table-cell-${id}`);
  const states = (): Record<string, TableColumnRenderState> => region().injector.get(NatTableState).columnRenderStates();

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    fixture = TestBed.createComponent(LayoutHost);
    host = fixture.componentInstance;
  });

  describe('GIVEN: fixed widths and plain text', () => {
    describe.each([
      [100, 60],
      [500, 12]
    ])('WHEN: mounting %i rows and %i columns', (height, width) => {
      // A full 6,000-cell jsdom fixture took up to 17.6 s on CI. Only the counts below guard
      // performance.
      it('THEN: it mounts all 6,000 values without body layout directives or inline styles', { timeout: 30_000 }, async () => {
        host.rows = records(height, width);
        host.columns.set(fields(width));
        await fixture.whenStable();

        const cells = queryAll(fixture, '[data-testid^="nat-table-cell-"]');

        expect(columns().map((col) => col.style.width)).toStrictEqual(Array.from({ length: width }, (_, i) => `${100 + i}px`));
        expect(cells).toHaveLength(6000);
        expect(cells.every((item) => getDebugNode(item)?.providerTokens.includes(NatTableBodyCellLayout) === false)).toBe(true);
        expect(cells.every((element) => !element.hasAttribute('style'))).toBe(true);
        expect(cells.every((element, index) => element.textContent === `${Math.floor(index / width)}-${index % width}`)).toBe(true);
        expect(cells.filter((element) => element.getAttribute('scope') === 'row')).toHaveLength(height);
      });
    });
  });

  describe('GIVEN: a stable column definition with signal-backed metadata', () => {
    describe('WHEN: the label, activation and dimensions change independently', () => {
      it('THEN: it refreshes the affected column and respects the current activation setting', async () => {
        const label = signal('Amount');
        const enabled = signal(true);
        const size = signal(120);

        host.columns.set([
          ...fields(1),
          {
            accessorKey: 'c1',
            header: 'Field 1',
            size: 120,
            meta: {
              get hiddenHeaderLabel(): string {
                return label();
              },
              get rowActivation(): boolean {
                return enabled();
              },
              get headerSize(): number {
                return size();
              }
            }
          }
        ]);
        await fixture.whenStable();
        const unchanged = states()['c0'];
        const header = byId('nat-table-header-c1');

        expect(header.textContent).toBe('Amount');
        label.set('Price');
        await fixture.whenStable();
        expect(header.textContent).toBe('Price');
        label.set('Cost');
        await fixture.whenStable();
        expect(header.textContent).toBe('Cost');

        enabled.set(false);
        await fixture.whenStable();
        cell('c1').click();
        expect(host.activate).not.toHaveBeenCalled();

        enabled.set(true);
        await fixture.whenStable();
        cell('c1').click();
        expect(host.activate).toHaveBeenCalledTimes(1);

        size.set(185);
        await fixture.whenStable();
        expect(header.style.width).toBe('185px');
        expect(states()['c0']).toBe(unchanged);
      });
    });
  });

  describe('GIVEN: a grouped header and mixed column constraints', () => {
    describe('WHEN: a visible column changes its bounds and later returns to a fixed width', () => {
      it('THEN: it refreshes the group span and drops obsolete bounds and overrides', async () => {
        const group = (column: ColumnDef<Row>): ColumnDef<Row>[] => [
          { id: 'group', header: 'Group', columns: [...fields(2), column] }
        ];

        host.columns.set(group({ accessorKey: 'c2', size: 130, minSize: 85, maxSize: 160 }));
        await fixture.whenStable();
        const initial = states()['c2'];

        host.columns.set(group({ accessorKey: 'c2', size: 130, minSize: 92, maxSize: 145, meta: { cellMaxLines: 4 } }));
        host.state.set({ columnVisibility: { c1: false } });
        await fixture.whenStable();

        expect(states()['c2']).not.toBe(initial);
        expect(byId('nat-table-header-group').getAttribute('colspan')).toBe('2');
        expect(cell('c2').style.minWidth).toBe('92px');
        expect(cell('c2').style.maxWidth).toBe('145px');
        expect(cell('c2').style.getPropertyValue('--nat-table-cell-max-lines')).toBe('4');

        host.columns.set(group({ accessorKey: 'c2', size: 130 }));
        host.state.set({ columnVisibility: {} });
        await fixture.whenStable();

        expect(byId('nat-table-header-group').getAttribute('colspan')).toBe('3');
        expect(columns()[2].style.width).toBe('130px');
        expect(cell('c2').hasAttribute('style')).toBe(false);
      });
    });

    describe('WHEN: the table moves from fixed to intrinsic sizing', () => {
      it('THEN: it preserves grouped headers, independent bounds, height and clamp overrides', async () => {
        host.columns.set([
          {
            id: 'group',
            header: 'Group',
            columns: [
              ...fields(1),
              { accessorKey: 'c1', size: 130, minSize: 85, maxSize: 160, meta: { headerSize: 110 } },
              { accessorKey: 'c2', size: 116, meta: { cellHeight: '3rem', cellMaxLines: 3 } },
              { accessorKey: 'c3', size: 90, meta: { cellMaxLines: Infinity } }
            ]
          }
        ]);
        await fixture.whenStable();

        expect(byId('nat-table-header-group').getAttribute('colspan')).toBe('4');
        expect(byId('nat-table-header-group').getAttribute('scope')).toBe('colgroup');
        expect(byId('nat-table-header-c1').style.width).toBe('110px');
        expect(cell('c0').style.width).toBe('');
        expect(cell('c1').style.minWidth).toBe('85px');
        expect(cell('c1').style.maxWidth).toBe('160px');
        expect(cell('c2').style.height).toBe('3rem');
        expect(cell('c2').style.getPropertyValue('--nat-table-cell-max-lines')).toBe('3');
        expect(cell('c3').classList.contains('is-cell-clamped')).toBe(false);

        host.mode.set('fill');
        await fixture.whenStable();

        expect(cell('c0').style.width).toBe('100px');
        expect(cell('c1').style.minWidth).toBe('85px');
        expect(cell('c2').style.height).toBe('3rem');
        expect(cell('c3').classList.contains('is-cell-clamped')).toBe(false);
      });

      it('THEN: it stops keeping cells on one line in columns that now size to their content', async () => {
        host.columns.set([{ accessorKey: 'c1', meta: { cellMaxLines: 1 } }]);
        await fixture.whenStable();

        expect(cell('c1').classList.contains('is-one-line')).toBe(true);

        host.mode.set('fill');
        await fixture.whenStable();

        expect(cell('c1').classList.contains('is-one-line')).toBe(false);
      });
    });
  });

  describe('GIVEN: two pins at each logical edge', () => {
    beforeEach(async () => {
      host.state.set({ columnPinning: { start: ['c1', 'c0'], end: ['c5', 'c4'] } });
      await fixture.whenStable();
    });

    describe.each(['ltr', 'rtl'] as const)('WHEN: resizing, hiding and moving columns repeatedly in %s', (direction) => {
      it('THEN: it updates both sticky edges, retains a stable center and releases hidden layouts', async () => {
        host.direction.set(direction);
        const center = states()['c2'];
        const body = cell('c2');

        for (let cycle = 0; cycle < 4; cycle++) {
          const previous = states()['c3'];
          const start = 130 + cycle;
          const end = 150 + cycle;

          host.state.set({
            columnPinning: { start: ['c1', 'c0'], end: ['c5', 'c4'] },
            columnSizing: { c1: start, c4: end },
            columnVisibility: { c3: false }
          });
          await fixture.whenStable();

          expect(Object.keys(states())).toStrictEqual(['c1', 'c0', 'c2', 'c5', 'c4']);
          expect(cell('c0').style.insetInlineStart).toBe(`${start}px`);
          expect(cell('c5').style.insetInlineEnd).toBe(`${end}px`);
          expect(byId('nat-table-header-c0').style.insetInlineStart).toBe(`${start}px`);
          expect(byId('nat-table-header-c5').style.insetInlineEnd).toBe(`${end}px`);

          host.state.set({
            columnPinning: { start: ['c4', 'c0'], end: ['c5', 'c1'] },
            columnSizing: { c1: start, c4: end },
            columnVisibility: {},
            columnOrder: ['c3', 'c2']
          });
          await fixture.whenStable();

          expect(Object.keys(states())).toStrictEqual(['c4', 'c0', 'c3', 'c2', 'c5', 'c1']);
          expect(states()['c3']).not.toBe(previous);
          expect(states()['c2']).toBe(center);
          expect(cell('c2')).toBe(body);
          expect(cell('c0').style.insetInlineStart).toBe(`${end}px`);
          expect(cell('c5').style.insetInlineEnd).toBe(`${start}px`);
        }
      });
    });

    describe('WHEN: the outer start column resizes', () => {
      it('THEN: it invalidates only the resized column and the adjacent sticky offset', async () => {
        const before = states();
        const center = cell('c2');

        host.state.update((state) => ({ ...state, columnSizing: { c1: 184 } }));
        await fixture.whenStable();

        const after = states();

        expect(Object.keys(before).filter((id) => before[id] !== after[id])).toStrictEqual(['c1', 'c0']);
        expect(cell('c2')).toBe(center);
        expect(cell('c1').style.width).toBe('184px');
        expect(columns()[0].style.width).toBe('184px');
        expect(cell('c0').style.insetInlineStart).toBe('184px');
        expect(byId('nat-table-header-c0').style.insetInlineStart).toBe('184px');
        expect(cell('c5').style.insetInlineEnd).toBe('104px');
      });
    });

    describe('WHEN: a plain center column resizes', () => {
      it('THEN: it writes the new width once to the column and never to its body cells', async () => {
        const before = states();
        const body = cell('c3');
        const unchanged = region().injector.get(NatTableState).visibleColumns()[2];

        expect(unchanged.id).toBe('c2');
        const reads = vi.spyOn(unchanged, 'getSize');
        const mutations: MutationRecord[] = [];

        const writes = new MutationObserver((batch) => mutations.push(...batch));

        writes.observe(byId('nat-table-static'), { attributes: true, attributeFilter: ['style'], subtree: true });
        host.state.update((state) => ({ ...state, columnSizing: { c3: 177 } }));
        await fixture.whenStable();
        writes.disconnect();

        // Rebuilding the render state would read each size again for the cell styles.
        expect(reads).toHaveBeenCalledTimes(1);
        reads.mockRestore();
        expect(Object.keys(before).filter((id) => before[id] !== states()[id])).toStrictEqual(['c3']);
        expect(cell('c3')).toBe(body);
        expect(columns()[3].style.width).toBe('177px');
        const targets = mutations.map((entry) => (entry.target as HTMLElement).dataset['testid']);

        expect(targets.filter((id) => id === 'nat-table-col')).toHaveLength(1);
        expect(targets.filter((id) => id?.startsWith('nat-table-cell-'))).toHaveLength(0);
      });
    });

    describe('WHEN: columns reorder, hide and switch pin zones in RTL', () => {
      it('THEN: it keeps the body in colgroup order and retains unaffected columns', async () => {
        const before = states();

        host.direction.set('rtl');
        host.state.set({
          columnVisibility: { c4: false },
          columnOrder: ['c3', 'c2'],
          columnPinning: { start: ['c0'], end: ['c1', 'c5'] }
        });
        await fixture.whenStable();

        const after = states();

        expect(after['c3']).toBe(before['c3']);
        expect(after['c2']).toBe(before['c2']);
        expect(after['c4']).toBeUndefined();
        expect(cell('c0').style.insetInlineStart).toBe('0px');
        expect(cell('c1').style.insetInlineStart).toBe('');
        expect(cell('c1').style.insetInlineEnd).toBe('105px');
        expect(cell('c5').style.insetInlineEnd).toBe('0px');
        expect(Array.from((byId('nat-table-row') as HTMLTableRowElement).cells, (item) => item.dataset['columnId'])).toStrictEqual([
          'c0',
          'c3',
          'c2',
          'c1',
          'c5'
        ]);
        expect(columns().map((col) => col.style.width)).toStrictEqual(['100px', '103px', '102px', '101px', '105px']);
      });
    });
  });
});
