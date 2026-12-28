import type { DoCheck, QueryList } from '@angular/core';
import {
  Component,
  Directive,
  ElementRef,
  ErrorHandler,
  ViewChildren,
  input,
  provideZonelessChangeDetection,
  signal
} from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';

import { flexRenderComponent } from '@tanstack/angular-table';

import { MoveHost, columns } from '../test-helpers/static-moves-host.helper';
import { queryAll, queryRequired } from '../test-helpers/table-dom.helper';
import { TestTableSurface } from '../test-helpers/table-hosts.helper';
import { NatTableCellTemplate } from '../ui/table-cell-template.directive';
import { firstStep } from './static-row-order';
import { NatTable } from './static-table';

type Items = ReturnType<MoveHost['items']>;

const createItems = (): Items => Array.from({ length: 40 }, (_, rank) => ({ id: `item-${rank}`, rank }));

/** The same numbers in every run. */
const createRandom = (): ((limit: number) => number) => {
  let seed = 1;

  return (limit) => {
    seed = (seed * 48_271) % 2_147_483_647;

    return seed % limit;
  };
};

const ids = (items: Items): string[] => items.map(({ id }) => id);

/** Four rows change places among the others. */
const move = (items: Items): Items => {
  const moving = new Set([3, 10, 25, 31]);
  const others = items.filter((_, place) => !moving.has(place));

  return others.toSpliced(6, 0, items[25], items[31]).toSpliced(30, 0, items[3], items[10]);
};

@Directive({ selector: '[check]' })
class Check implements DoCheck {
  public readonly check = input.required<() => void>();

  public ngDoCheck(): void {
    this.check()();
  }
}

@Component({ selector: 'test-cell', template: 'Cell' })
class Cell {}

const renderCell = (): unknown => flexRenderComponent(Cell);

@Component({
  selector: 'test-row-reader',
  imports: [Check, NatTable, NatTableCellTemplate, TestTableSurface],
  template: `
    <nat-table-surface>
      <nat-table [columns]="fields()" [data]="items()" accessibleName="Items">
        <ng-template let-position="rowIndex" let-row="row" natTableCell="rank">
          <span #cell [check]="failOnce">{{ read(row.id, position) }}</span>
        </ng-template>
      </nat-table>
    </nat-table-surface>
  `
})
class RowReader {
  // eslint-disable-next-line @angular-eslint/prefer-signals -- a signal query updates later than this one
  @ViewChildren('cell', { read: ElementRef }) public readonly cells!: QueryList<ElementRef<HTMLElement>>;

  public readonly items = signal(createItems());
  public readonly reads = new Set<string>();
  public fails = false;
  public readonly fields = signal(columns(2));

  protected readonly failOnce = (): void => {
    if (!this.fails) return;

    this.fails = false;

    throw new Error('Failed.');
  };

  protected read(id: string, position: number): string {
    const text = this.items().some((item) => item.id === id) ? `${id} at ${position}` : `${id} is gone`;

    this.reads.add(text);

    return text;
  }
}

describe('FEATURE: The order that a sort shows first', () => {
  const steps = (order: readonly number[]): readonly unknown[] | undefined =>
    firstStep(
      order.map((_, place) => ({ id: `${place}` })),
      order.map((place) => ({ id: `${place}` }))
    )?.map(({ id }) => Number(id));

  it.each([
    { change: 'nothing moves', order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
    { change: 'one row goes up', order: [0, 7, 1, 2, 3, 4, 5, 6, 8, 9] },
    { change: 'one row goes down', order: [0, 2, 3, 4, 5, 6, 7, 1, 8, 9] },
    { change: 'neighbors swap', order: [1, 0, 2, 3, 4, 5, 6, 7, 9, 8] },
    { change: 'it would take out hardly fewer rows', order: [6, 0, 1, 8, 3, 4, 5, 7, 2, 9] },
    { change: 'every row moves', order: [9, 8, 7, 6, 5, 4, 3, 2, 1, 0] }
  ])('THEN: there is none if $change', ({ order }) => {
    expect(steps(order)).toBeUndefined();
  });

  // Work that grows with the square of the rows would take far longer than a test may.
  it('THEN: there is none if half of 100,000 rows goes to the end, turned around', () => {
    const places = Array.from({ length: 100_000 }, (_, place) => place);

    expect(steps([...places.slice(50_000), ...places.slice(0, 50_000).toReversed()])).toBeUndefined();
  });

  it('THEN: rows that go up come last, in reverse, and the others keep their places', () => {
    expect(steps([8, 0, 1, 10, 2, 3, 4, 5, 6, 7, 9, 11])).toStrictEqual([0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 10, 8]);
    expect(steps([8, 0, 1, 10, 3, 4, 5, 6, 7, 9, 2, 11])).toStrictEqual([0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 10, 8]);
  });

  it('THEN: it has the new items, without those that come or go', () => {
    const before = Array.from('a-bcdefghij', (id) => ({ id }));
    const after = Array.from('iaj+bcdefgh', (id) => ({ id }));

    const first = firstStep(before, after);

    expect(first?.map(({ id }) => id)).toStrictEqual(Array.from('abcdefghji'));
    expect(first?.every((item) => after.includes(item))).toBe(true);
  });
});

describe('FEATURE: Rows that stay in the page during a sort', () => {
  let fixture: ComponentFixture<MoveHost>;
  let host: MoveHost;
  const handleError = vi.fn();

  const body = (): HTMLElement => queryRequired(fixture, '[data-testid="nat-table-static-body"]');
  const rows = (): HTMLElement[] => queryAll(fixture, '[data-testid="nat-table-row"]');
  const shownIds = (): (string | undefined)[] => rows().map((row) => row.dataset['rowId']);

  /** The rows that leave their place, also when they come back at once. */
  const takenOutBy = async (items: Items): Promise<Set<string | undefined>> => {
    const takenOut = new Set<string | undefined>();
    const collect = (records: readonly MutationRecord[]): void => {
      for (const { removedNodes } of records) {
        for (const node of removedNodes) if (node instanceof HTMLElement) takenOut.add(node.dataset['rowId']);
      }
    };

    const observer = new MutationObserver(collect);

    observer.observe(body(), { childList: true });
    host.items.set(items);
    await fixture.whenStable();
    collect(observer.takeRecords());
    observer.disconnect();

    return takenOut;
  };

  beforeEach(() => {
    handleError.mockReset();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: ErrorHandler, useValue: { handleError } }],
      rethrowApplicationErrors: false
    });
    fixture = TestBed.createComponent(MoveHost);
    host = fixture.componentInstance;
    host.items.set(createItems());
  });

  describe.each([
    { content: 'text', edit: false },
    { content: 'fields', edit: true }
  ])('GIVEN: rows with $content', ({ edit }) => {
    beforeEach(async () => {
      host.edit.set(edit);
      await fixture.whenStable();
    });

    describe('WHEN: some rows go up and others go down', () => {
      it('THEN: only the rows that move leave their place', async () => {
        const items = host.items();
        const next = move(items);
        const before = new Map(rows().map((row) => [row.dataset['rowId'], row]));
        const takenOut = await takenOutBy(next);

        expect(takenOut).toStrictEqual(new Set(['item-3', 'item-10', 'item-25', 'item-31']));
        expect(shownIds()).toStrictEqual(ids(next));
        expect(rows().every((row) => before.get(row.dataset['rowId']) === row)).toBe(true);
      });
    });
  });

  describe.each([
    { others: 'text', fields: columns(2) },
    { others: 'components', fields: [...columns(2), { id: 'component', cell: renderCell }] }
  ])('GIVEN: an app that reads its rows, next to $others', ({ fields }) => {
    let page: ComponentFixture<RowReader>;
    let reader: RowReader;

    beforeEach(async () => {
      page = TestBed.createComponent(RowReader);
      reader = page.componentInstance;
      reader.fields.set(fields);
      await page.whenStable();
      reader.reads.clear();
    });

    describe('WHEN: some rows go up and others go down', () => {
      it('THEN: no cell sees a place in between', async () => {
        const next = move(reader.items());

        reader.items.set(next);
        await page.whenStable();

        const before = createItems().map(({ id }, position) => `${id} at ${position}`);
        const after = next.map(({ id }, position) => `${id} at ${position}`);

        expect(new Set([...reader.reads].filter((text) => !before.includes(text)))).toStrictEqual(
          new Set(after.filter((text) => !before.includes(text)))
        );
      });
    });

    describe('WHEN: a row leaves in the same update', () => {
      it('THEN: its cell is not rendered again', async () => {
        reader.items.set(move(reader.items()).filter(({ id }) => id !== 'item-20'));
        await page.whenStable();

        expect(reader.reads).not.toContain('item-20 is gone');
      });
    });

    describe('WHEN: a new row comes in the same update', () => {
      it('THEN: its queries find the new cell', async () => {
        reader.items.set([...move(reader.items()), { id: 'new', rank: 40 }]);
        await page.whenStable();

        expect(reader.cells).toHaveLength(41);
      });
    });

    describe('WHEN: a cell fails while they move', () => {
      it('THEN: every row still gets to its new place, and the error is reported', async () => {
        const next = move(reader.items());

        reader.fails = true;
        reader.items.set(next);
        await page.whenStable();

        expect(handleError).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message: 'Failed.' }));
        expect(queryAll(page, '[data-testid="nat-table-row"] th').map((cell) => cell.textContent.trim())).toStrictEqual(ids(next));
      });
    });
  });

  describe.each([
    { content: 'text', edit: false, group: undefined, extra: [] },
    { content: 'components', edit: false, group: undefined, extra: [{ id: 'component', cell: renderCell }] },
    { content: 'fields', edit: true, group: undefined, extra: [] },
    { content: 'fields and sub-headers', edit: true, group: 'rank', extra: [] }
  ])('GIVEN: rows with $content', ({ edit, group, extra }) => {
    const editor = (row: HTMLElement): HTMLInputElement | null => row.querySelector('[data-testid="rank-editor"]');

    const shown = (target: ComponentFixture<MoveHost>): string[] =>
      queryAll(target, '[data-testid="nat-table-static-body"] > tr').map(
        (row) => `${row.dataset['rowId']} ${row.className} ${row.textContent} ${editor(row)?.ariaLabel} ${editor(row)?.value}`
      );

    const create = (items: Items, fields: ReturnType<typeof columns>): ComponentFixture<MoveHost> => {
      const next = TestBed.createComponent(MoveHost);

      next.componentInstance.edit.set(edit);
      next.componentInstance.group.set(group);
      next.componentInstance.fields.set([...fields, ...extra]);
      next.componentInstance.items.set(items);
      next.detectChanges();

      return next;
    };

    describe('WHEN: rows come, go, change and move, also together with the columns', () => {
      it('THEN: the table looks like a new one after every change', () => {
        const random = createRandom();
        let items: Items = createItems().slice(0, 12);
        let fields = columns(2);

        fixture = create(items, fields);

        for (let step = 0; step < 10; step++) {
          items = items.filter(() => random(10) > 0).map((item) => (random(3) ? item : { ...item, rank: random(3) }));
          items = [...items, ...Array.from({ length: random(4) + 1 }, (_, i) => ({ id: `${step}-${i}`, rank: random(3) }))];

          const lifted = Array.from({ length: random(4) }, () => items[random(items.length)]);

          items = [...new Set([...lifted, ...items])];
          fields = random(3) ? fields : columns(2 + random(2));
          fixture.componentInstance.fields.set([...fields, ...extra]);
          fixture.componentInstance.items.set(items);
          fixture.detectChanges();

          const fresh = create(items, fields);

          expect(shown(fixture)).toStrictEqual(shown(fresh));
          fresh.destroy();
        }
      });
    });
  });
});
