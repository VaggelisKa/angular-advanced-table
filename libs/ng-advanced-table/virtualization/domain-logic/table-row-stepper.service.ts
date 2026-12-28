import { DOCUMENT, isPlatformServer } from '@angular/common';
import {
  ApplicationRef,
  ChangeDetectorRef,
  DestroyRef,
  ElementRef,
  ErrorHandler,
  Injectable,
  NgZone,
  PLATFORM_ID,
  PendingTasks,
  afterRenderEffect,
  computed,
  inject,
  linkedSignal,
  signal,
  untracked
} from '@angular/core';

import type { ɵNatTableRowSteps as NatTableRowSteps, ɵNatTableRowStepsBody as NatTableRowStepsBody, Row } from 'ng-advanced-table';

import { runAfterPaint } from '../utils/after-paint.util';
import type { DrawnRows } from '../utils/next-rows.util';
import { continueRows, firstRows, moreRows } from '../utils/next-rows.util';
import type { RowGroups } from '../utils/row-steps.util';
import { DEFAULT_FIRST_ROWS, measureRows } from '../utils/row-steps.util';

type PageRows = { readonly rows: readonly Row[]; readonly groups: RowGroups };

const EMPTY_PAGE: PageRows = { rows: [], groups: new Map() };

/** A class of its own, so that the directive shows only its input to apps. */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- one per table, provided by its directive.
@Injectable()
export class NatTableRowStepper implements NatTableRowSteps {
  /** The directive sets it before the table reads any row. */
  public firstRows?: () => number;

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly app = inject(ApplicationRef);
  private readonly table = inject(ChangeDetectorRef);
  private readonly errors = inject(ErrorHandler);
  private readonly zone = inject(NgZone);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));
  /** Hydration needs the same rows as the server drew. */
  private hydrating = this.host.querySelector('[data-testid="nat-table-row"]') !== null;

  private readonly body = signal<NatTableRowStepsBody | null>(null);
  /** None while the body shows a state. */
  private readonly rows = computed(() => {
    const body = this.body();

    return body?.bodyState() === 'rows' ? body.bodyRows() : [];
  });

  private readonly drawn = linkedSignal<PageRows, DrawnRows>({
    source: () => ({ rows: this.rows(), groups: this.body()?.subHeaderGroups() ?? EMPTY_PAGE.groups }),
    computation: (page, previous) => untracked(() => this.start(page, previous?.source, previous?.value))
  });

  private readonly unfinished = computed(() => this.drawn().count < this.rows().length);

  public readonly drawnRows = computed(() =>
    this.unfinished() ? [...this.rows().slice(0, this.drawn().count), ...this.drawn().waiting] : this.rows()
  );

  private readonly missing = computed(() => this.rows().length - this.drawnRows().length);
  public readonly rowCount = computed(() => (this.missing() ? (this.body()?.gridRowCount() ?? null) : null));
  public readonly redraws = computed(() => this.drawn().redraws);
  public readonly undrawnHeight = computed(() => Math.round(this.missing() * this.drawn().rowHeight));

  private cancel?: () => void;
  private stepStart = 0;

  private get first(): number {
    return untracked(() => this.firstRows?.() ?? DEFAULT_FIRST_ROWS);
  }

  public constructor() {
    afterRenderEffect({
      earlyRead: () => {
        const { rowHeight } = this.drawn();

        if (!this.unfinished()) {
          this.stop();

          return;
        }

        const measured = rowHeight ? null : measureRows(this.host);

        if (measured) this.drawn.update((drawn) => ({ ...drawn, rowHeight: measured.rowHeight }));
      }
    });

    inject(DestroyRef).onDestroy(() => this.stop());
  }

  public connect(body: NatTableRowStepsBody): void {
    this.body.set(body);
  }

  /** The browser does not wait for the next step. */
  public finish(): void {
    if (!this.unfinished()) return;

    this.stop();
    this.drawn.update(({ redraws }) => firstRows(this.rows().length, redraws));
    // An app can print from a render hook, where a tick of the whole app is not allowed.
    this.table.detectChanges();
  }

  private start({ rows, groups }: PageRows, before: PageRows = EMPTY_PAGE, previous?: DrawnRows): DrawnRows {
    const total = rows.length;
    const first = this.first;

    if (this.drawsAll(total)) return firstRows(total, previous?.redraws);

    const current = previous ? [...before.rows.slice(0, previous.count), ...previous.waiting] : [];
    const next =
      previous && current.length
        ? continueRows(
            this.host,
            { rows, current, first, groups, currentGroups: before.groups },
            previous,
            previous.count < before.rows.length
          )
        : firstRows(first, previous?.redraws);

    // A last step for a handful of rows is not worth another layout.
    if (total - next.count <= first) return firstRows(total, previous?.redraws);

    // Not after the render, which an error anywhere on the page can end early.
    this.schedule();

    return next;
  }

  private drawsAll(total: number): boolean {
    if (this.isServer || this.first === 0) return true;

    if (!this.hydrating || total === 0) return false;

    this.hydrating = false;

    return true;
  }

  private schedule(): void {
    this.stepStart = performance.now();

    if (this.cancel) return;

    // Tests and tools that wait for the page also wait for the last row.
    const finished = this.pendingTasks.add();
    const cancel = runAfterPaint(this.document, this.zone, () => this.draw());

    this.cancel = (): void => {
      cancel();
      finished();
    };
  }

  private stop(): void {
    this.cancel?.();
    this.cancel = undefined;
  }

  private draw(): void {
    const { cancel, stepStart } = this;
    const drawn = untracked(this.drawn);

    // Rows that changed since the last render have just started over, because they were read.
    if (this.stepStart === stepStart) {
      const change = { rows: untracked(this.rows), first: this.first, time: performance.now() - stepStart };

      this.drawn.set(moreRows(this.host, drawn, change));
    }

    this.cancel = undefined;

    if (untracked(this.unfinished)) this.schedule();

    try {
      // Render in this task. Angular can also wait for the next frame, which would block the page
      // for longer.
      this.app.tick();
    } catch (error) {
      this.errors.handleError(error);
    } finally {
      cancel?.();
    }
  }
}
