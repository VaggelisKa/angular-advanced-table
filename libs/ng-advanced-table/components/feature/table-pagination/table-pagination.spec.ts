import { Component, ErrorHandler, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import type { NatTableQueryState } from 'ng-advanced-table';
import { NatGrid } from 'ng-advanced-table';

import { baseColumns, buildRows } from '../../test-helpers/table-data.helper';
import { root } from '../../test-helpers/table-dom.helper';
import { NatTablePager } from '../table-pager/table-pager';
import { NatTableSurface } from '../table-surface/table-surface';
import { NatTablePagination } from './table-pagination';

const PROPOSAL_LIMIT = 10;

@Component({
  selector: 'nat-bound-page-size-host',
  imports: [NatGrid, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface [query]="query()" (queryChange)="onQueryChange($event)">
      <nat-table-pagination [pageSizeOptions]="pageSizeOptions()" />
      <nat-grid [columns]="columns" [data]="rows" accessibleName="Operations table" />
    </nat-table-surface>
  `
})
class BoundPageSizeHost {
  protected readonly rows = buildRows(50);
  protected readonly columns = baseColumns;
  public readonly pageSizeOptions = signal<readonly number[]>([10, 25, 50]);
  public readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 1, pageSize: 10 } });
  public readonly proposals: (NatTableQueryState['pagination'] | undefined)[] = [];
  public accept = true;

  protected onQueryChange(next: Partial<NatTableQueryState>): void {
    this.proposals.push(next.pagination);

    // A correction that never settles blocks the thread, so no test timeout can end it. The rethrowing
    // `ErrorHandler` below lets this error out of the output listener and stop the loop.
    if (this.proposals.length > PROPOSAL_LIMIT) {
      throw new Error('The page size correction does not settle.');
    }

    if (this.accept) {
      this.query.set(next);
    }
  }
}

@Component({
  selector: 'nat-late-page-host',
  imports: [NatGrid, NatTablePager, NatTablePagination, NatTableSurface],
  template: `
    <button data-testid="outside-button" type="button">Outside</button>
    <nat-table-surface [query]="query()" (queryChange)="requested = $event">
      <nat-table-pagination [pageSizeOptions]="[10]" />
      <nat-table-pager />
      <nat-grid [columns]="columns" [data]="rows()" accessibleName="Operations table" />
    </nat-table-surface>
  `
})
class LatePageHost {
  public readonly rows = signal(buildRows(30));
  protected readonly columns = baseColumns;
  public readonly query = signal<Partial<NatTableQueryState>>({ pagination: { pageIndex: 1, pageSize: 10 } });
  public requested: Partial<NatTableQueryState> = {};
}

@Component({
  selector: 'nat-conditional-table-host',
  imports: [NatGrid, NatTablePagination, NatTableSurface],
  template: `
    <nat-table-surface
      [initialState]="initialState"
      [query]="query"
      (paginationChange)="pages.push($event)"
      (queryChange)="proposals.push($event.pagination)">
      @if (shown()) {
        <nat-grid [columns]="columns" [data]="rows" accessibleName="Operations table" />
      }
      <nat-table-pagination [pageSizeOptions]="[25, 50]" />
    </nat-table-surface>
  `
})
class ConditionalTableHost {
  protected readonly columns = baseColumns;
  protected readonly rows = buildRows(100);
  public readonly shown = signal(true);
  public initialState: Partial<NatTableQueryState> = {};
  public query: Partial<NatTableQueryState> = {};
  public readonly pages: NatTableQueryState['pagination'][] = [];
  public readonly proposals: (NatTableQueryState['pagination'] | undefined)[] = [];
}

describe('FEATURE: pager focus', () => {
  let fixture: ComponentFixture<LatePageHost>;

  const byTestId = (testId: string): HTMLButtonElement =>
    root(fixture).querySelector(`[data-testid="${testId}"]`) as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LatePageHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    fixture = TestBed.createComponent(LatePageHost);
    document.body.append(root(fixture));
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
  });

  describe.each(['nat-table-pagination', 'nat-table-pager'])('GIVEN: %s and an app that accepts a page later', (pager) => {
    const requestPage = async (button: 'next' | 'previous'): Promise<void> => {
      byTestId(`${pager}-${button}`).focus();
      byTestId(`${pager}-${button}`).click();
      await fixture.whenStable();

      expect(document.activeElement).toBe(byTestId(`${pager}-${button}`));
    };

    const acceptPage = async (): Promise<void> => {
      fixture.componentInstance.query.set(fixture.componentInstance.requested);
      await fixture.whenStable();
    };

    describe('WHEN: the last page arrives while Next still has focus', () => {
      it('THEN: it moves focus to Previous', async () => {
        await requestPage('next');
        await acceptPage();

        expect(byTestId(`${pager}-next`).disabled).toBe(true);
        expect(document.activeElement).toBe(byTestId(`${pager}-previous`));
      });
    });

    describe('WHEN: the user has scrolled away before the last page arrives', () => {
      it('THEN: it moves focus without scrolling back to the pager', async () => {
        const focusPrevious = vi.spyOn(byTestId(`${pager}-previous`), 'focus');

        await requestPage('next');
        await acceptPage();

        expect(focusPrevious).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
      });
    });

    describe('WHEN: the first page arrives while Previous still has focus', () => {
      it('THEN: it moves focus to Next', async () => {
        await requestPage('previous');
        await acceptPage();

        expect(byTestId(`${pager}-previous`).disabled).toBe(true);
        expect(document.activeElement).toBe(byTestId(`${pager}-next`));
      });
    });

    describe('WHEN: no button has focus when the page arrives', () => {
      it('THEN: it does not pull focus into the pager', async () => {
        await requestPage('next');
        byTestId(`${pager}-next`).blur();
        await acceptPage();

        expect(byTestId(`${pager}-next`).disabled).toBe(true);
        expect(document.activeElement).toBe(document.body);
      });
    });

    describe('WHEN: the user has moved on before the page arrives', () => {
      it('THEN: it leaves focus where it is', async () => {
        await requestPage('next');
        byTestId('outside-button').focus();
        await acceptPage();

        expect(byTestId(`${pager}-next`).disabled).toBe(true);
        expect(document.activeElement).toBe(byTestId('outside-button'));
      });
    });
  });
});

describe('FEATURE: NatTablePagination page size', () => {
  let fixture: ComponentFixture<BoundPageSizeHost>;
  let host: BoundPageSizeHost;

  const pageSizeSelect = (): HTMLSelectElement =>
    root(fixture).querySelector('[data-testid="nat-table-pagination-page-size"]') as HTMLSelectElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BoundPageSizeHost],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: ErrorHandler,
          useValue: {
            handleError: (error: unknown): void => {
              throw error;
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BoundPageSizeHost);
    host = fixture.componentInstance;
    await fixture.whenStable();
    host.proposals.length = 0;
  });

  describe('GIVEN: a bound query', () => {
    describe('WHEN: it sets a page size that is not one of the options', () => {
      it('THEN: it moves to the first page of the first option once', async () => {
        host.query.set({ pagination: { pageIndex: 2, pageSize: 20 } });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([{ pageIndex: 0, pageSize: 10 }]);
        expect(host.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 10 });
        expect(pageSizeSelect().value).toBe('10');
      });

      it('THEN: it proposes the first option once when the consumer keeps its own value', async () => {
        host.accept = false;
        host.query.set({ pagination: { pageIndex: 2, pageSize: 20 } });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([{ pageIndex: 0, pageSize: 10 }]);
        expect(host.query().pagination).toStrictEqual({ pageIndex: 2, pageSize: 20 });
      });
    });

    describe('WHEN: it sets a page size that is one of the options', () => {
      it('THEN: it keeps the bound page', async () => {
        host.query.set({ pagination: { pageIndex: 1, pageSize: 25 } });
        await fixture.whenStable();

        expect(host.proposals).toStrictEqual([]);
        expect(pageSizeSelect().value).toBe('25');
      });
    });
  });

  describe('GIVEN: a table that mounts with a page size that is not one of the options', () => {
    const mountWith = async (query: Partial<NatTableQueryState>): Promise<void> => {
      fixture.destroy();
      fixture = TestBed.createComponent(BoundPageSizeHost);
      host = fixture.componentInstance;
      host.pageSizeOptions.set([12, 24]);
      host.query.set(query);
      await fixture.whenStable();
    };

    describe('WHEN: the default page size applies', () => {
      it('THEN: it starts with the first option and reports it', async () => {
        await mountWith({});

        expect(pageSizeSelect().value).toBe('12');
        expect(host.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 12 });
      });
    });

    describe('WHEN: the bound query sets the page size', () => {
      it('THEN: it starts with the first option and reports it', async () => {
        await mountWith({ pagination: { pageIndex: 2, pageSize: 20 } });

        expect(pageSizeSelect().value).toBe('12');
        expect(host.query().pagination).toStrictEqual({ pageIndex: 0, pageSize: 12 });
      });
    });
  });
});

describe('FEATURE: pagination when a table loads', () => {
  const mount = async (setup: (host: ConditionalTableHost) => void): Promise<ComponentFixture<ConditionalTableHost>> => {
    await TestBed.configureTestingModule({
      imports: [ConditionalTableHost],
      providers: [provideZonelessChangeDetection()]
    }).compileComponents();

    const fixture = TestBed.createComponent(ConditionalTableHost);

    setup(fixture.componentInstance);
    await fixture.whenStable();

    return fixture;
  };

  describe('GIVEN: a table inside @if and page sizes that leave out the default', () => {
    describe('WHEN: the table starts on a page of its own', () => {
      it('THEN: it opens on that page without an event', async () => {
        const fixture = await mount((host) => {
          host.initialState = { pagination: { pageIndex: 2, pageSize: 25 } };
        });

        expect(fixture.componentInstance.pages).toStrictEqual([]);
        expect(fixture.componentInstance.proposals).toStrictEqual([]);
        expect(root(fixture).textContent).toContain('Page 3 of 4');
      });
    });

    describe('WHEN: the table appears later', () => {
      it('THEN: it opens on its starting page without an event', async () => {
        const fixture = await mount((host) => {
          host.initialState = { pagination: { pageIndex: 2, pageSize: 25 } };
          host.shown.set(false);
        });

        fixture.componentInstance.shown.set(true);
        await fixture.whenStable();

        expect(fixture.componentInstance.pages).toStrictEqual([]);
        expect(fixture.componentInstance.proposals).toStrictEqual([]);
        expect(root(fixture).textContent).toContain('Page 3 of 4');
      });
    });

    describe('WHEN: the table starts with a page size that is not the first option', () => {
      it('THEN: it shows that page size', async () => {
        const fixture = await mount((host) => {
          host.initialState = { pagination: { pageIndex: 0, pageSize: 50 } };
        });
        const select = root(fixture).querySelector<HTMLSelectElement>('[data-testid="nat-table-pagination-page-size"]');

        expect(select?.value).toBe('50');
      });
    });

    describe('WHEN: a bound page size is not one of the options', () => {
      it('THEN: it proposes the first option once', async () => {
        const fixture = await mount((host) => {
          host.query = { pagination: { pageIndex: 2, pageSize: 7 } };
        });

        expect(fixture.componentInstance.pages).toStrictEqual([{ pageIndex: 0, pageSize: 25 }]);
        expect(fixture.componentInstance.proposals).toStrictEqual([{ pageIndex: 0, pageSize: 25 }]);
      });
    });
  });
});
