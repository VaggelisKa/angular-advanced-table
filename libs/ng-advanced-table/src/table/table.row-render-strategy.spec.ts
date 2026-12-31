import { Component, DestroyRef, Directive, computed, inject, input, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { NatTableRowRenderStrategy } from '../common/row-render-strategy.type';
import type { ColumnDef } from '../common/table-features.type';
import { NatTableRowRenderStrategyRegistry } from '../domain-logic/table-row-render-strategy.service';
import { NatTableService } from '../domain-logic/table.service';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableRowPlaceholderTemplate } from '../ui/table-row-placeholder-template.directive';
import { NatTableSubHeaderTemplate } from '../ui/table-sub-header-template.directive';
import { NatGrid } from './table';

type TestRow = { readonly id: string; readonly name: string };

@Directive({ selector: 'nat-grid[testDuplicateRowWindow]' })
class TestDuplicateRowWindow {
  public constructor() {
    const registry = inject(NatTableRowRenderStrategyRegistry);
    const destroyRef = inject(DestroyRef);
    const strategy: NatTableRowRenderStrategy = {
      items: signal([
        { index: -1, start: 0, end: 40 },
        { index: 1, start: 40, end: 80 },
        { index: 1, start: 40, end: 80 },
        { index: 2, start: 120, end: 80 },
        { index: 3, start: Number.NaN, end: 160 },
        { index: 5, start: 200, end: 240 }
      ]),
      totalSize: signal(200),
      rowHeight: signal(40)
    };

    destroyRef.onDestroy(registry.register(strategy));
  }
}

@Directive({ selector: 'nat-grid[testInvalidRowWindowMetrics]' })
class TestInvalidRowWindowMetrics {
  public constructor() {
    const registry = inject(NatTableRowRenderStrategyRegistry);
    const destroyRef = inject(DestroyRef);
    const strategy: NatTableRowRenderStrategy = {
      items: signal([{ index: 1, start: 40, end: 80 }]),
      totalSize: signal(160),
      rowHeight: signal(40)
    };

    destroyRef.onDestroy(registry.register(strategy));
  }
}

@Directive({ selector: 'nat-grid[testNonMonotonicRowWindow]' })
class TestNonMonotonicRowWindow {
  public constructor() {
    const registry = inject(NatTableRowRenderStrategyRegistry);
    const destroyRef = inject(DestroyRef);
    const strategy: NatTableRowRenderStrategy = {
      items: signal([
        { index: 1, start: 120, end: 160 },
        { index: 2, start: 40, end: 80 }
      ]),
      totalSize: signal(200),
      rowHeight: signal(40)
    };

    destroyRef.onDestroy(registry.register(strategy));
  }
}

@Directive({ selector: 'nat-grid[testRemoteRowWindow]' })
class TestRemoteRowWindow {
  public constructor() {
    const registry = inject(NatTableRowRenderStrategyRegistry);
    const destroyRef = inject(DestroyRef);
    const strategy: NatTableRowRenderStrategy = {
      items: signal([
        { index: 2, start: 80, end: 120 },
        { index: 3, start: 120, end: 160 },
        { index: 4, start: 160, end: 200 },
        { index: 8, start: 320, end: 360 }
      ]),
      totalSize: signal(40_000),
      rowHeight: signal(40),
      logicalRowCount: signal<number | null>(1000),
      rowWindowOffset: signal(3)
    };

    destroyRef.onDestroy(registry.register(strategy));
  }
}

@Component({
  selector: 'test-remote-row-window-host',
  imports: [NatGrid, TestRemoteRowWindow],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows" accessibleName="Remote row window" testRemoteRowWindow />`
})
class RemoteRowWindowHost {
  protected readonly rows: TestRow[] = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Row ${index}` }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'id', header: 'Id' }
  ];
}

@Component({
  selector: 'test-remote-row-window-template-host',
  imports: [NatGrid, NatTableRowPlaceholderTemplate, TestRemoteRowWindow],
  providers: [NatTableService],
  template: `
    <nat-grid [columns]="columns" [data]="rows" accessibleName="Remote row window with template" testRemoteRowWindow>
      <ng-template let-column="column" let-logicalIndex natTableRowPlaceholder>
        <span class="test-placeholder-content">{{ logicalIndex }}:{{ column.id }}</span>
      </ng-template>
    </nat-grid>
  `
})
class RemoteRowWindowTemplateHost {
  protected readonly rows: TestRow[] = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Row ${index}` }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [
    { accessorKey: 'name', header: 'Name' },
    { accessorKey: 'id', header: 'Id' }
  ];
}

@Component({
  selector: 'test-custom-row-window-host',
  imports: [NatGrid, TestDuplicateRowWindow],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows" accessibleName="Custom row window" testDuplicateRowWindow />`
})
class CustomRowWindowHost {
  protected readonly rows: TestRow[] = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Row ${index}` }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [{ accessorKey: 'name', header: 'Name' }];
}

@Component({
  selector: 'test-invalid-row-window-host',
  imports: [NatGrid, TestInvalidRowWindowMetrics],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows" accessibleName="Invalid row window" testInvalidRowWindowMetrics />`
})
class InvalidRowWindowHost {
  protected readonly rows: TestRow[] = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Row ${index}` }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [{ accessorKey: 'name', header: 'Name' }];
}

@Component({
  selector: 'test-non-monotonic-row-window-host',
  imports: [NatGrid, TestNonMonotonicRowWindow],
  providers: [NatTableService],
  template: `<nat-grid [columns]="columns" [data]="rows" accessibleName="Non-monotonic row window" testNonMonotonicRowWindow />`
})
class NonMonotonicRowWindowHost {
  protected readonly rows: TestRow[] = Array.from({ length: 5 }, (_, index) => ({ id: String(index), name: `Row ${index}` }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [{ accessorKey: 'name', header: 'Name' }];
}

@Directive({ selector: 'nat-grid[testMovingRowWindow]' })
class TestMovingRowWindow {
  /** Index of the only row in the window. */
  public readonly testMovingRowWindow = input.required<number>();

  public constructor() {
    const registry = inject(NatTableRowRenderStrategyRegistry);
    const destroyRef = inject(DestroyRef);
    const strategy: NatTableRowRenderStrategy = {
      items: computed(() => {
        const index = this.testMovingRowWindow();

        return [{ index, start: index * 40, end: index * 40 + 40 }];
      }),
      totalSize: signal(200),
      rowHeight: signal(40)
    };

    destroyRef.onDestroy(registry.register(strategy));
  }
}

@Component({
  selector: 'test-grouped-row-window-host',
  imports: [NatGrid, NatTableSubHeaderTemplate, TestMovingRowWindow],
  providers: [NatTableService],
  template: `
    <nat-grid
      [columns]="columns"
      [data]="rows"
      [testMovingRowWindow]="index()"
      accessibleName="Grouped row window"
      subHeaderColumn="name">
      <ng-template let-value natTableSubHeader><input [attr.aria-label]="value" data-testid="draft" /></ng-template>
    </nat-grid>
  `
})
class GroupedRowWindowHost {
  public readonly index = signal(1);
  protected readonly rows: TestRow[] = ['a', 'b', 'c', 'd', 'e'].map((name, index) => ({ id: String(index), name }));
  protected readonly columns: ColumnDef<TestRow, unknown>[] = [{ accessorKey: 'name', header: 'Name' }];
}

describe('FEATURE: custom NatGrid row-render strategies', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CustomRowWindowHost,
        GroupedRowWindowHost,
        InvalidRowWindowHost,
        NonMonotonicRowWindowHost,
        RemoteRowWindowHost,
        RemoteRowWindowTemplateHost
      ],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();
  });

  describe('GIVEN: a custom range contains duplicate and invalid geometry', () => {
    describe('WHEN: the table renders the custom row window', () => {
      it('THEN: it mounts that logical row only once', async () => {
        const fixture = TestBed.createComponent(CustomRowWindowHost);

        await fixture.whenStable();

        const rows = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLTableRowElement>('tbody tr.data-row');
        const table = (fixture.nativeElement as HTMLElement).querySelector<HTMLTableElement>('table') as HTMLTableElement;
        const spacers = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLTableRowElement>('tbody tr.virtual-spacer-row');

        expect(rows).toHaveLength(1);
        expect(rows[0].dataset['rowIndex']).toBe('1');
        expect(rows[0].getAttribute('aria-rowindex')).toBe('3');
        expect(table.getAttribute('aria-rowcount')).toBe('6');
        expect([...spacers].every((spacer) => spacer.getAttribute('aria-hidden') === 'true')).toBe(true);

        fixture.destroy();
      });
    });
  });

  describe('GIVEN: a custom strategy reports less total space than its logical rows require', () => {
    describe('WHEN: the table renders the custom row window', () => {
      it('THEN: it falls back to every logical row without virtual spacers', async () => {
        const fixture = TestBed.createComponent(InvalidRowWindowHost);

        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;

        expect(host.querySelectorAll('tbody tr.data-row')).toHaveLength(5);
        expect(host.querySelectorAll('tbody tr.virtual-spacer-row')).toHaveLength(0);
        expect(host.querySelector('table')?.getAttribute('aria-rowcount')).toBe('6');

        fixture.destroy();
      });
    });
  });

  describe('GIVEN: a custom range moves backward in vertical space', () => {
    describe('WHEN: the table renders the custom row window', () => {
      it('THEN: it discards the non-monotonic row and preserves the reported total size', async () => {
        const fixture = TestBed.createComponent(NonMonotonicRowWindowHost);

        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const rows = [...host.querySelectorAll<HTMLTableRowElement>('tbody tr.data-row')];
        const spacerHeights = [...host.querySelectorAll<HTMLElement>('tbody .virtual-spacer-cell')].map((spacer) =>
          Number.parseFloat(spacer.style.height)
        );

        expect(rows.map((row) => row.dataset['rowIndex'])).toStrictEqual(['1']);
        expect(spacerHeights).toStrictEqual([120, 40]);
        expect(spacerHeights.reduce((total, height) => total + height, rows.length * 40)).toBe(200);

        fixture.destroy();
      });
    });
  });

  describe('GIVEN: a custom strategy declares a remote logical extent around its loaded window', () => {
    describe('WHEN: the table renders mounted slots inside and outside the loaded window', () => {
      it('THEN: it renders busy placeholder grid rows with absolute ARIA metadata and structurally complete cells', async () => {
        const fixture = TestBed.createComponent(RemoteRowWindowHost);

        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const table = host.querySelector('table') as HTMLTableElement;
        const loadedRows = [...host.querySelectorAll<HTMLTableRowElement>('tbody tr.data-row[data-row-id]')];
        const placeholderRows = [...host.querySelectorAll<HTMLTableRowElement>('[data-testid="nat-table-row-placeholder"]')];

        expect(table.getAttribute('aria-rowcount')).toBe('1001');
        expect(loadedRows.map((row) => [row.dataset['rowIndex'], row.getAttribute('aria-rowindex')])).toStrictEqual([
          ['3', '5'],
          ['4', '6']
        ]);
        expect(placeholderRows.map((row) => [row.dataset['rowIndex'], row.getAttribute('aria-rowindex')])).toStrictEqual([
          ['2', '4'],
          ['8', '10']
        ]);
        expect(placeholderRows.every((row) => row.getAttribute('aria-busy') === 'true')).toBe(true);
        expect(placeholderRows.every((row) => row.querySelectorAll('td[ngGridCell][data-column-id]').length === 2)).toBe(true);
        // No position by design, because aria-rowindex already announces it.
        expect(placeholderRows[0].querySelector('.sr-only')?.textContent).toBe('Loading.');

        fixture.destroy();
      });

      it('THEN: its placeholder rows say only that they load, so that nothing in them passes for data', async () => {
        const fixture = TestBed.createComponent(RemoteRowWindowHost);

        await fixture.whenStable();

        const rows = queryAll(fixture, '[data-testid="nat-table-row-placeholder"]');

        expect(rows.map((row) => row.textContent.trim())).toStrictEqual(['Loading.', 'Loading.']);

        fixture.destroy();
      });
    });

    describe('WHEN: the table renders placeholder slots with a natTableRowPlaceholder template', () => {
      it('THEN: it renders the template once per placeholder cell with the logical index and column', async () => {
        const fixture = TestBed.createComponent(RemoteRowWindowTemplateHost);

        await fixture.whenStable();

        const host = fixture.nativeElement as HTMLElement;
        const templateContents = [...host.querySelectorAll<HTMLElement>('.test-placeholder-content')];

        expect(templateContents.map((content) => content.textContent)).toStrictEqual(['2:name', '2:id', '8:name', '8:id']);

        fixture.destroy();
      });
    });
  });

  describe('GIVEN: a windowed grid with an input in every sub-header', () => {
    describe('WHEN: the window moves on and a row view is used for another group', () => {
      it('THEN: the text stays out of the next group, and the space above includes its sub-header', async () => {
        const fixture = TestBed.createComponent(GroupedRowWindowHost);

        await fixture.whenStable();

        const draft = (): HTMLInputElement => queryRequired(fixture, '[data-testid="draft"]');
        const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-body"] > tr');
        const [, , row] = rows();

        draft().value = 'draft';
        fixture.componentInstance.index.set(2);
        await fixture.whenStable();

        expect([draft().ariaLabel, draft().value]).toStrictEqual(['c', '']);
        expect(rows().map(({ dataset }) => dataset['testid'])).toStrictEqual([
          'nat-table-virtual-spacer',
          'nat-table-sub-header-row',
          'nat-table-row',
          'nat-table-virtual-spacer'
        ]);
        expect(rows()[2]).toBe(row);
        expect(rows().map((element) => element.getAttribute('aria-rowindex'))).toStrictEqual([null, '6', '7', null]);
      });
    });
  });
});
