import {
  ApplicationRef,
  Injectable,
  afterRenderEffect,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked
} from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_ROW_WINDOW_HOST } from 'ng-advanced-table';
import type { NatTableRowWindowHost, ɵNatTableColumnWindowHost } from 'ng-advanced-table';

import {
  ALL_COLUMNS,
  COLUMN_MARGIN,
  INITIAL_COLUMN_SPAN,
  createColumnGaps,
  moveColumnSpan,
  resolveColumnWindow
} from '../utils/column-window.util';
import { NatTableVirtualLayoutService } from './table-virtual-layout.service';

type DrawnColumns = ReadonlySet<number> | null;

const widthOf = (columns: readonly { readonly width: number }[]): number => columns.reduce((sum, { width }) => sum + width, 0);

const isSameWindow = (a: DrawnColumns, b: DrawnColumns): boolean =>
  a === b || (a !== null && b !== null && a.size === b.size && [...a].every((place) => b.has(place)));

// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- one instance is scoped to NatTableVirtualize.
@Injectable()
export class NatTableVirtualColumnsService<TData extends RowData = RowData> {
  private readonly state = inject(NAT_TABLE_ROW_WINDOW_HOST) as NatTableRowWindowHost<TData> & ɵNatTableColumnWindowHost;
  private readonly layout = inject<NatTableVirtualLayoutService<TData>>(NatTableVirtualLayoutService);
  private readonly app = inject(ApplicationRef);

  private readonly span = signal(INITIAL_COLUMN_SPAN);
  private readonly focusedId = signal<string | undefined>(undefined);
  /** Where a key is about to move focus. The cell that has it stays too, because removing that drops focus. */
  private readonly targetId = signal<string | undefined>(undefined);
  private readonly ids = computed(() => this.state.visibleColumns().map(({ id }) => id));

  /** The place of the column that had focus last. The grid stays in that place when the column goes away. */
  private readonly focusedPlace = linkedSignal<{ ids: string[]; id: string | undefined }, number>({
    source: () => ({ ids: this.ids(), id: this.focusedId() }),
    computation: ({ ids, id }, previous) => {
      const place = id === undefined ? -1 : ids.indexOf(id);

      return place === -1 ? Math.min(previous?.value ?? 0, ids.length - 1) : place;
    }
  });

  private readonly columns = computed(() => {
    const widths = this.state.resolvedColumnWidths();

    return this.state.visibleColumns().map((column) => ({
      width: widths[column.id] ?? 0,
      pinned: column.getIsPinned(),
      isRowHeader: column.columnDef.meta?.rowHeader === true
    }));
  });

  private readonly drawn = computed<DrawnColumns>(
    () => {
      // Without a layout, as in jsdom, no view can tell the columns apart.
      if (this.layout.viewportWidth() === 0) return null;

      const focused = this.focusedPlace();
      const target = this.ids().indexOf(this.targetId() ?? '');

      return resolveColumnWindow(
        this.columns().map(({ width, pinned, isRowHeader }, place) => ({
          width,
          // The neighbors too, for the next arrow key. Screen readers announce the row headers.
          isKept: place === 0 || place === target || !!pinned || isRowHeader || Math.abs(place - focused) <= 1
        })),
        this.span()
      );
    },
    { equal: isSameWindow }
  );

  /** What the last render drew. Keys can come faster than renders. */
  private rendered: DrawnColumns = null;

  public constructor() {
    this.state.columnWindow.set((fields) => {
      const drawn = this.drawn();

      return drawn ? createColumnGaps(fields, drawn) : fields;
    });

    effect(() => {
      const table = this.state.tableRegionRef()?.nativeElement.querySelector('table');

      if (this.drawn()) table?.setAttribute('aria-colcount', `${this.ids().length}`);
      else table?.removeAttribute('aria-colcount');
    });

    afterRenderEffect(() => {
      this.rendered = this.drawn();
    });

    // All of these move the columns without a scroll event.
    afterRenderEffect(() => {
      this.state.resolvedDirection();
      this.layout.viewportWidth();
      this.columns();
      this.update();
    });
  }

  /** Follows the scroll position. */
  public update(): void {
    const region = untracked(this.state.tableRegionRef)?.nativeElement;
    const viewport = untracked(this.layout.viewportWidth);

    if (!region || !viewport) return;

    const columns = untracked(this.columns);
    const total = widthOf(columns);
    const hidden = total - viewport;

    // Every column is within the margin, wherever the reader scrolls. Reading the position would only cost a layout.
    if (hidden <= COLUMN_MARGIN) {
      this.span.set(ALL_COLUMNS);

      return;
    }

    const scrolled = Math.abs(region.scrollLeft);
    // The table can have another direction than the page, and then the region opens at its last column.
    const isReversed = (getComputedStyle(region).direction === 'rtl') !== (untracked(this.state.resolvedDirection) === 'rtl');
    const start = isReversed ? hidden - scrolled : scrolled;
    const from = start + widthOf(columns.filter(({ pinned }) => pinned === 'start'));
    const to = start + viewport - widthOf(columns.filter(({ pinned }) => pinned === 'end'));

    this.span.update((span) => moveColumnSpan(span, { from, to }, total));
  }

  public onFocusIn(columnId: string | undefined, pendingId: string | undefined): void {
    this.focusedId.set(columnId);
    this.targetId.set(pendingId);
  }

  public prepareFocus(columnId: string | undefined): void {
    this.targetId.set(columnId);
  }

  /** The grid moves focus as soon as it gets a key, so what the key leads to has to be there before. */
  public prepareKey({ key = '' }: Partial<KeyboardEvent>): void {
    // The first render can finish an earlier move of focus, and then the key starts from there.
    for (let renders = 0; renders < 2 && !this.isReadyFor(key); renders++) this.app.tick();
  }

  private isReadyFor(key: string): boolean {
    const last = this.ids().length - 1;
    const focused = this.focusedPlace();
    const isRendered = (place: number): boolean => !this.rendered || place < 0 || place > last || this.rendered.has(place);

    if (key === 'End') {
      this.prepareFocus(this.ids().at(-1));

      return isRendered(last);
    }

    return !key.startsWith('Arrow') || [focused - 1, focused, focused + 1].every(isRendered);
  }
}
