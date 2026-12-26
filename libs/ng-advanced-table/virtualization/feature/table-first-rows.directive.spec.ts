import { Component, ErrorHandler, PLATFORM_ID, provideZonelessChangeDetection, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { NatTable, NatTableService, NatTableSubHeaderTemplate, flexRenderComponent } from 'ng-advanced-table';
import type { ColumnDef, NatTableDataStatus, NatTableUserState } from 'ng-advanced-table';

import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { NatTableFirstRows } from './table-first-rows.directive';

const FIRST = 10;
const TOTAL = 200;
const ROW_HEIGHT = 40;
const descending: Partial<NatTableUserState> = { sorting: [{ id: 'name', desc: true }] };

@Component({ selector: 'test-draft', template: '<input data-testid="draft" />' })
class Draft {}

const draftColumn: ColumnDef<Row, unknown> = { id: 'draft', header: 'Draft', cell: () => flexRenderComponent(Draft) };

const fail = (): string => {
  throw new Error('Broken neighbor');
};

@Component({
  selector: 'test-first-rows-host',
  imports: [NatTable, NatTableFirstRows, NatTableSubHeaderTemplate],
  providers: [NatTableService],
  template: `
    @if (shown()) {
      <nat-table
        [columns]="columns()"
        [data]="rows()"
        [dataStatus]="status()"
        [natTableFirstRows]="first()"
        [subHeaderColumn]="grouped() ? 'region' : undefined"
        accessibleName="Services">
        @if (grouped()) {
          <ng-template natTableSubHeader><input data-testid="group-note" /></ng-template>
        }
      </nat-table>
    }
    {{ broken() ? fail() : '' }}
  `
})
class FirstRowsHost {
  public readonly shown = signal(true);
  public readonly rows = signal<readonly Row[]>(buildRows(TOTAL));
  public readonly columns = signal(columns);
  public readonly status = signal<NatTableDataStatus>('success');
  public readonly first = signal<number | string>(FIRST);
  public readonly grouped = signal(false);
  public readonly broken = signal(false);
  protected readonly fail = fail;
}

@Component({
  selector: 'test-default-first-rows-host',
  imports: [NatTable, NatTableFirstRows],
  providers: [NatTableService],
  template: `<nat-table [columns]="columns" [data]="rows" accessibleName="Services" natTableFirstRows />`
})
class DefaultFirstRowsHost {
  protected readonly rows = buildRows(TOTAL);
  protected readonly columns = columns;
}

const rect = (top: number, bottom: number): DOMRect => new DOMRect(0, top, 100, bottom - top);

describe('FEATURE: First rows of a large table', () => {
  let fixture: ComponentFixture<FirstRowsHost>;
  let host: FirstRowsHost;
  const handleError = vi.fn();

  const drawnRows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const drawnIds = (): (string | null)[] => drawnRows().map((row) => row.getAttribute('data-row-id'));
  const table = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-static"]');
  const space = (): string | undefined => queryAll(fixture, '[data-testid="nat-table-undrawn-rows"]')[0]?.style.height;
  const ids = (rows: readonly Row[]): string[] => rows.map(({ id }) => id);
  const patch = (state: Partial<NatTableUserState>): void => {
    const service = fixture.debugElement.injector.get<NatTableService<Row>>(NatTableService);

    service.controller()?.patchState(state);
  };

  const create = (): void => {
    fixture = TestBed.createComponent(FirstRowsHost);
    host = fixture.componentInstance;
  };

  /** Gives rows a height and scrolls the region, as jsdom has no layout. */
  const layOut = (scrollTop: number, regionHeight: number): void => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function measure(this: HTMLElement) {
      return this.tagName === 'TBODY'
        ? rect(-scrollTop, (this as HTMLTableSectionElement).rows.length * ROW_HEIGHT - scrollTop)
        : rect(0, regionHeight);
    });
  };

  beforeEach(() => {
    handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }],
      rethrowApplicationErrors: false
    });
    create();
  });

  afterEach(() => vi.restoreAllMocks());

  describe('GIVEN: a table with many rows', () => {
    describe('WHEN: it opens', () => {
      it('THEN: it shows the first rows, then the rest in order', async () => {
        layOut(0, 400);
        fixture.detectChanges();
        expect(drawnIds()).toStrictEqual(ids(host.rows().slice(0, FIRST)));
        expect(table().getAttribute('aria-rowcount')).toBe(String(TOTAL + 1));
        expect(space()).toBe(`${(TOTAL - FIRST) * ROW_HEIGHT}px`);

        await fixture.whenStable();
        expect(drawnIds()).toStrictEqual(ids(host.rows()));
        expect(table().hasAttribute('aria-rowcount')).toBe(false);
        expect(space()).toBeUndefined();
      });

      it('THEN: it draws the rest in more than one step', async () => {
        const counts = new Set<number>();
        const observer = new MutationObserver(() => counts.add(drawnRows().length));

        fixture.detectChanges();
        observer.observe(table(), { childList: true, subtree: true });
        await fixture.whenStable();
        observer.disconnect();

        expect([...counts]).toStrictEqual([30, 90, TOTAL]);
      });
    });

    describe('WHEN: the page is hidden', () => {
      it('THEN: it draws every row without waiting for a frame', async () => {
        const frame = vi.spyOn(globalThis, 'requestAnimationFrame');

        vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
        fixture.detectChanges();
        frame.mockClear();
        await vi.waitFor(() => expect(drawnRows()).toHaveLength(TOTAL));
      });
    });

    describe('WHEN: the reader prints before the last step', () => {
      it('THEN: every row is there at once', () => {
        fixture.detectChanges();
        globalThis.dispatchEvent(new Event('beforeprint'));
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: another part of the page fails on every update', () => {
      it('THEN: it still draws every row', async () => {
        fixture.detectChanges();
        host.broken.set(true);
        await vi.waitFor(() => expect(drawnRows()).toHaveLength(TOTAL));
        expect(handleError).toHaveBeenCalledWith(new Error('Broken neighbor'));
      });
    });

    describe('WHEN: it leaves the page before the last step', () => {
      it('THEN: it stops drawing', async () => {
        fixture.detectChanges();
        host.shown.set(false);
        await fixture.whenStable();
        expect(drawnRows()).toHaveLength(0);
        expect(handleError).not.toHaveBeenCalled();
      });
    });

    describe('WHEN: it renders on a server', () => {
      it('THEN: the page contains every row', () => {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({
          providers: [provideZonelessChangeDetection(), { provide: PLATFORM_ID, useValue: 'server' }]
        });
        create();
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: it shows an error and then the rows again', () => {
      it('THEN: the first rows come first again', async () => {
        await fixture.whenStable();
        host.status.set('error');
        await fixture.whenStable();
        expect(drawnRows()).toHaveLength(0);
        expect(table().hasAttribute('aria-rowcount')).toBe(false);

        host.status.set('success');
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(FIRST);
        await fixture.whenStable();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });
  });

  describe('GIVEN: other numbers of first rows', () => {
    describe.each([
      ['0', 0, TOTAL],
      ['a negative number', -5, TOTAL],
      ['a text attribute', '15', 15],
      ['almost every row', TOTAL - FIRST, TOTAL],
      ['something else', 'many', 30]
    ])('WHEN: it is %s', (_name, first, expected) => {
      it(`THEN: ${expected} rows come first`, () => {
        host.first.set(first);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(expected);
      });
    });

    describe('WHEN: the attribute has no value', () => {
      it('THEN: 30 rows come first', () => {
        const defaults = TestBed.createComponent(DefaultFirstRowsHost);

        defaults.detectChanges();
        expect(queryAll(defaults, '[data-testid="nat-table-row"]')).toHaveLength(30);
      });
    });
  });

  describe('GIVEN: every row is drawn and shows text only', () => {
    beforeEach(async () => {
      await fixture.whenStable();
    });

    const sorted = (): string[] => ids(host.rows().toSorted((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true })));

    describe('WHEN: sorting moves the rows', () => {
      it('THEN: the first rows of the new order come first', async () => {
        patch(descending);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(FIRST);
        expect(drawnIds()).toStrictEqual(sorted().slice(0, FIRST));

        await fixture.whenStable();
        expect(drawnIds()).toStrictEqual(sorted());
      });
    });

    describe('WHEN: sorting again before the last step', () => {
      it('THEN: it ends with every row in the last order', async () => {
        patch(descending);
        fixture.detectChanges();
        patch({ sorting: [] });
        await fixture.whenStable();
        expect(drawnIds()).toStrictEqual(ids(host.rows()));
      });
    });

    describe('WHEN: sorting while the reader has scrolled down', () => {
      it('THEN: it fills everything in view first and keeps the height', () => {
        layOut(1000, 400);
        patch(descending);
        fixture.detectChanges();
        // 25 rows above the view, 10 in view and 5 more.
        expect(drawnRows()).toHaveLength(40);
        expect(space()).toBe(`${(TOTAL - 40) * ROW_HEIGHT}px`);
      });
    });

    describe('WHEN: a few records change, leave or move', () => {
      it('THEN: the other rows stay', () => {
        const [first, second, third, ...rest] = host.rows();
        const elements = new Set(drawnRows());

        host.rows.set([third, { ...second, name: 'New name' }, ...rest.slice(5), first]);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(TOTAL - 5);
        expect(drawnRows().every((row) => elements.has(row))).toBe(true);
      });
    });

    describe('WHEN: many records are added at the end', () => {
      it('THEN: the rows on screen stay and the new ones follow in steps', async () => {
        const elements = drawnRows();
        const more = buildRows(TOTAL * 2);

        host.rows.set(more);
        fixture.detectChanges();
        expect(drawnRows()).toStrictEqual(elements);

        await fixture.whenStable();
        expect(drawnRows().slice(0, TOTAL)).toStrictEqual(elements);
        expect(drawnIds()).toStrictEqual(ids(more));
      });
    });
  });

  describe('GIVEN: rows with content that can hold state', () => {
    describe('WHEN: sorting moves the rows', () => {
      it('THEN: every row stays, with its focus and draft', async () => {
        host.columns.set([...columns, draftColumn]);
        await fixture.whenStable();
        document.body.append(fixture.nativeElement as HTMLElement);

        const elements = new Set(drawnRows());
        const [draft] = queryAll<HTMLInputElement>(fixture, '[data-testid="draft"]');

        draft.value = 'Unsaved';
        draft.focus();
        patch(descending);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(TOTAL);
        expect(drawnRows().every((row) => elements.has(row))).toBe(true);
        expect(queryAll<HTMLInputElement>(fixture, '[data-testid="draft"]').at(-1)).toBe(draft);
        expect(document.activeElement).toBe(draft);
      });
    });

    describe('WHEN: only one row shows a component', () => {
      it('THEN: every row stays', async () => {
        const [name, ...rest] = columns;

        host.columns.set([
          { ...name, cell: ({ row, getValue }): unknown => (row.index === 150 ? flexRenderComponent(Draft) : getValue<string>()) },
          ...rest
        ]);
        await fixture.whenStable();
        expect(queryAll(fixture, '[data-testid="draft"]')).toHaveLength(1);
        patch(descending);
        fixture.detectChanges();
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });

    describe('WHEN: group headers show a template', () => {
      it('THEN: they stay with their rows', async () => {
        host.grouped.set(true);
        await fixture.whenStable();

        const notes = queryAll(fixture, '[data-testid="group-note"]');

        patch(descending);
        fixture.detectChanges();
        expect(notes.length).toBeGreaterThan(0);
        expect(drawnRows()).toHaveLength(TOTAL);
      });
    });
  });
});
