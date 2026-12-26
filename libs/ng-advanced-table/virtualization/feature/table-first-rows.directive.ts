import { DOCUMENT, isPlatformServer } from '@angular/common';
import {
  ApplicationRef,
  ChangeDetectorRef,
  DestroyRef,
  Directive,
  ElementRef,
  ErrorHandler,
  NgZone,
  PLATFORM_ID,
  PendingTasks,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked
} from '@angular/core';

import { NAT_TABLE_ROW_STEPS } from 'ng-advanced-table';
import type { NatTableRowSteps, NatTableRowStepsBody, Row } from 'ng-advanced-table';

import { runAfterPaint } from '../utils/after-paint.util';
import { DEFAULT_FIRST_ROWS, compareRows, firstRowsAttribute, measureRows, nextRowCount } from '../utils/row-steps.util';

/** Rows that keep changing can start over this often before every row is drawn. */
const MOST_RESTARTS = 2;

type Drawn = {
  readonly count: number;
  /** Average height of a row, or 0 while it is unknown. */
  readonly rowHeight: number;
  /** How often rows had to leave to be drawn again. */
  readonly redraws: number;
  /** How often that happened since every row was last drawn. */
  readonly restarts: number;
};

type NextRows = Pick<Drawn, 'count' | 'rowHeight'> & { readonly redrawn: boolean };

/**
 * Shows the first rows of a large `NatTable` at once and draws the rest in
 * short steps right after. Without it, no row appears before all are ready.
 *
 * Set it to a few more rows than fit on the screen. A bare attribute means 30,
 * and 0 turns it off. Sorting also shows the visible rows first, as long as the
 * rows hold only text. Rows with other content stay in place and move in one go.
 *
 * Until the last step, find in page reaches only the rows that are drawn.
 * Printing, server rendering and hydration always draw every row.
 */
@Directive({
  selector: 'nat-table[natTableFirstRows]',
  providers: [{ provide: NAT_TABLE_ROW_STEPS, useExisting: NatTableFirstRows }],
  host: { '(window:beforeprint)': 'finish()' }
})
export class NatTableFirstRows implements NatTableRowSteps {
  /** How many rows to show first; 0 or `false` shows all. A new number counts from the next change of the rows. */
  public readonly natTableFirstRows = input(DEFAULT_FIRST_ROWS, { transform: firstRowsAttribute });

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
  private readonly rows = computed(() => this.body()?.rows() ?? []);

  private readonly drawn = linkedSignal<readonly Row[], Drawn>({
    source: this.rows,
    computation: (rows, previous) => untracked(() => this.start(rows, previous?.source ?? [], previous?.value))
  });

  public readonly drawnCount = computed(() => this.drawn().count);
  public readonly redraws = computed(() => this.drawn().redraws);
  public readonly undrawnHeight = computed(() => {
    const { count, rowHeight } = this.drawn();

    return Math.round((this.rows().length - count) * rowHeight);
  });

  /** Whether a drawn row can show more than text. */
  private keepsRows = false;
  /** Cancels the next step. */
  private cancel?: () => void;

  public constructor() {
    afterRenderEffect({
      earlyRead: () => {
        const { count, rowHeight } = this.drawn();

        if (count >= this.rows().length) {
          this.stop();

          return;
        }

        const measured = rowHeight ? null : measureRows(this.body()?.region());

        if (measured) this.drawn.update((drawn) => ({ ...drawn, rowHeight: measured.rowHeight }));
      }
    });

    inject(DestroyRef).onDestroy(() => this.stop());
  }

  public connect(body: NatTableRowStepsBody): void {
    this.body.set(body);
  }

  public keepRows(): void {
    this.keepsRows = true;
  }

  /** Draws the remaining rows before the browser goes on, as it does not wait for the next step. */
  protected finish(): void {
    if (this.drawnCount() >= this.rows().length) return;

    this.stop();
    this.drawn.update((drawn) => ({ ...drawn, count: this.rows().length }));
    // An app can print from a render hook, where a tick of the whole app is not allowed.
    this.table.detectChanges();
  }

  /** How many rows to draw once the rows have changed. */
  private start(rows: readonly Row[], previousRows: readonly Row[], previous: Drawn | undefined): Drawn {
    const total = rows.length;
    const first = this.natTableFirstRows();
    const { redraws, restarts } = previous ?? { redraws: 0, restarts: 0 };

    if (this.drawsAll(total)) return { count: total, rowHeight: 0, redraws, restarts: 0 };

    const { count, rowHeight, redrawn } = previous?.count
      ? this.continue(rows, previousRows.slice(0, previous.count), previous, first)
      : { count: first, rowHeight: 0, redrawn: false };

    // A last step for a handful of rows is not worth another layout.
    if (total - count <= first) return { count: total, rowHeight, redraws, restarts: 0 };

    // Not after the render, which an error anywhere on the page can end early.
    this.schedule();

    const unfinished = previous !== undefined && previous.count < previousRows.length;
    const restarted = Number(redrawn);

    return { count, rowHeight, redraws: redraws + restarted, restarts: unfinished ? restarts + restarted : 0 };
  }

  private drawsAll(total: number): boolean {
    if (this.isServer || this.natTableFirstRows() === 0) return true;

    if (!this.hydrating || total === 0) return false;

    this.hydrating = false;

    return true;
  }

  private continue(rows: readonly Row[], current: readonly Row[], previous: Drawn, first: number): NextRows {
    const { drawn, changed } = compareRows(rows, current);
    // Redrawing pays off only when many rows would have to be created or moved.
    const keep = changed <= first || this.keepsRows || this.body()?.holdsState();
    // Starting over every time would never reach the last row while the rows keep changing.
    const least = previous.restarts < MOST_RESTARTS ? first : previous.count;
    const count = Math.max(first, least, keep ? drawn : 0);
    const redrawn = !keep || count < previous.count;

    if (rows.length - count <= first) return { count, rowHeight: 0, redrawn };

    // Rows that are in view now have to stay filled.
    const { rowHeight, visible } = measureRows(this.body()?.region()) ?? { rowHeight: 0, visible: 0 };

    return { count: Math.max(count, visible), rowHeight, redrawn };
  }

  private schedule(): void {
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
    const { cancel } = this;
    const total = untracked(this.rows).length;
    const count = nextRowCount(untracked(this.drawnCount), total, untracked(this.natTableFirstRows));

    this.cancel = undefined;
    this.drawn.update((drawn) => ({ ...drawn, count }));

    if (count < total) this.schedule();

    try {
      // Render in this task. Angular can also wait for the next frame, which would block the page for longer.
      this.app.tick();
    } catch (error) {
      this.errors.handleError(error);
    } finally {
      cancel?.();
    }
  }
}
