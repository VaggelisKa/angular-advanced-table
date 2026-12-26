import { DOCUMENT, isPlatformServer } from '@angular/common';
import {
  ApplicationRef,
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
  numberAttribute,
  signal,
  untracked
} from '@angular/core';

import { NAT_TABLE_ROW_STEPS } from 'ng-advanced-table';
import type { NatTableRowSteps, NatTableRowStepsBody, Row } from 'ng-advanced-table';

import { compareRows, measureRows, nextRowCount } from '../utils/row-steps.util';

const DEFAULT_FIRST_ROWS = 30;

type Drawn = {
  readonly count: number;
  /** Average height of a row, or 0 while it is unknown. */
  readonly rowHeight: number;
  /** How often rows had to leave to be drawn again later. */
  readonly redraws: number;
};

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
  /** How many rows to show first. */
  public readonly natTableFirstRows = input(DEFAULT_FIRST_ROWS, {
    transform: (value: unknown): number => Math.max(0, Math.ceil(numberAttribute(value, DEFAULT_FIRST_ROWS)))
  });

  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly app = inject(ApplicationRef);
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

    this.drawn.update((drawn) => ({ ...drawn, count: this.rows().length }));
    this.app.tick();
  }

  /** How many rows to draw once the rows have changed. */
  private start(rows: readonly Row[], previousRows: readonly Row[], previous: Drawn | undefined): Drawn {
    const total = rows.length;
    const first = this.natTableFirstRows();
    const redraws = previous?.redraws ?? 0;
    const { count, rowHeight } = previous?.count
      ? this.continue(rows, previousRows.slice(0, previous.count), first)
      : { count: first, rowHeight: 0 };

    // A last step for a handful of rows is not worth another layout.
    if (this.drawsAll(total) || total - count <= first) return { count: total, rowHeight, redraws };

    // Not after the render, which an error anywhere on the page can end early.
    this.schedule();

    return { count, rowHeight, redraws: previous && count < previous.count ? redraws + 1 : redraws };
  }

  private drawsAll(total: number): boolean {
    if (this.isServer || this.natTableFirstRows() === 0) return true;

    if (!this.hydrating || total === 0) return false;

    this.hydrating = false;

    return true;
  }

  private continue(rows: readonly Row[], current: readonly Row[], first: number): Pick<Drawn, 'count' | 'rowHeight'> {
    const { drawn, changed } = compareRows(rows, current);
    // Redrawing pays off only when many rows would have to be created or moved.
    const keep = changed <= first || this.keepsRows || this.body()?.holdsState();
    const count = keep ? Math.max(drawn, first) : first;

    if (rows.length - count <= first) return { count, rowHeight: 0 };

    // Rows that are in view now have to stay filled.
    const { rowHeight, visible } = measureRows(this.body()?.region()) ?? { rowHeight: 0, visible: 0 };

    return { count: Math.max(count, visible), rowHeight };
  }

  private schedule(): void {
    if (this.cancel) return;

    // Tests and tools that wait for the page also wait for the last row.
    const finished = this.pendingTasks.add();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;

    this.cancel = (): void => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      finished();
    };

    this.zone.runOutsideAngular(() => {
      const wait = (): void => {
        timer = setTimeout(() => this.draw());
      };

      // The browser paints between the frame and the timer. A hidden page has no frames.
      if (this.document.hidden) wait();
      else frame = requestAnimationFrame(wait);
    });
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
