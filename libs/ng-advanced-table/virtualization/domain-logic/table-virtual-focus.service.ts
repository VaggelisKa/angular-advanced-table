/* eslint-disable max-lines -- focus retention residual: one service owns roving-focus capture, id- and position-based retention, keyboard interception, and recovery across row-model, state-row, and remote window-fill transitions; the pieces share the same DOM listeners and retained signals, so splitting only relocates the coupling. */
import { DestroyRef, ElementRef, Injectable, afterRenderEffect, computed, inject, signal, untracked } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_BODY_STATE, NAT_TABLE_ROW_WINDOW_HOST } from 'ng-advanced-table';
import type { NatTableRowWindowHost } from 'ng-advanced-table';

import type { NatTableVirtualNavigationRequest, NatTableVirtualizerController } from '../common/table-virtualization.type';
import { readNatTableActiveBodyFocus, shouldClearNatTableFocusRetention } from '../utils/active-body-focus.util';
import { focusedElement } from '../utils/focused-element.util';
import { scrollNatTableCellHorizontallyIntoView } from '../utils/horizontal-scroll.util';
import { resolveNatTablePendingFocusCells } from '../utils/pending-focus-cell.util';
import { scrollNatTableCellVerticallyIntoView } from '../utils/scroll-target.util';
import {
  findOwnedNatTableAncestor,
  findOwnedNatTableBodyRow,
  findOwnedNatTableCell,
  findOwnedNatTablePlaceholderRow,
  findOwnedNatTableSubHeaderCell,
  findOwnedNatTableSubHeaderRow
} from '../utils/table-ownership.util';
import { resolveNatTableVirtualNavigation } from '../utils/table-virtual-keyboard.util';
import { NatTableVirtualColumnsService } from './table-virtual-columns.service';
import { NatTableVirtualLayoutService } from './table-virtual-layout.service';

type PendingVirtualFocus = {
  readonly rowIndex: NatTableVirtualNavigationRequest['rowIndex'] | null;
  readonly columnId: NatTableVirtualNavigationRequest['columnId'];
  readonly preferHeader?: boolean;
  /** Had focus before the row model changed: the cell, or something inside it. */
  readonly focused?: Element | null;
};

type RetainedCellPosition = {
  readonly logicalIndex: number;
  readonly columnId: string;
  /** `false` after focus went to nothing, such as an empty spot. Nothing may move focus back then. */
  readonly isFocused: boolean;
};

type RetainedSubHeader = {
  readonly id: symbol;
  /** The cell, or the control inside it. `null` after focus went to nothing, such as an empty spot. */
  readonly target: HTMLElement | null;
};

// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- one instance is scoped to NatTableVirtualize.
@Injectable()
export class NatTableVirtualFocusService<TData extends RowData = RowData> {
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly state = inject<NatTableRowWindowHost<TData>>(NAT_TABLE_ROW_WINDOW_HOST);
  private readonly layout = inject<NatTableVirtualLayoutService<TData>>(NatTableVirtualLayoutService);
  private readonly columns = inject<NatTableVirtualColumnsService<TData>>(NatTableVirtualColumnsService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly controller = signal<NatTableVirtualizerController | null>(null);
  /**
   * Kept while focus stays anywhere inside the table host, also on a header cell or an in-cell
   * control, so that the grid's tab stop is still in the DOM when focus returns.
   */
  private readonly retainedRowId = signal<string | null>(null);
  /**
   * Logical position of the last focused body cell. It is the only retention for a placeholder,
   * which has no row id, and the fallback for a loaded row that a remote window fill removes. Lets
   * the pending-focus effect put focus back on the same slot when a fill replaces the cell's DOM
   * node.
   */
  private readonly retainedCellPosition = signal<RetainedCellPosition | null>(null);
  /**
   * Sub-header that focus last landed on, instead of a row. It mounts together
   * with the row that opens its group, so that row is the one to keep.
   */
  private readonly retainedSubHeader = signal<RetainedSubHeader | null>(null);
  private readonly pendingFocus = signal<PendingVirtualFocus | null>(null);

  /**
   * Lazy, so that a table the user never focuses never builds the map, and one lookup per focus
   * move instead of an O(n) scan.
   */
  private readonly rowIndexById = computed(() => {
    const indexById = new Map<string, number>();

    this.state.bodyRows().forEach((row, index) => indexById.set(row.id, index));

    return indexById;
  });

  /** A sort can change it. */
  private readonly retainedSubHeaderRowId = computed(() => {
    const retained = this.retainedSubHeader();

    if (!retained) {
      return null;
    }

    for (const [rowId, { id }] of this.state.subHeaderItems()) {
      if (id === retained.id) {
        return rowId;
      }
    }

    return null;
  });

  /** In remote coordinates under remote windowing. */
  public readonly focusedLogicalIndex = computed(() => {
    // The row id follows the row through reorders and appends, so it wins whenever it still
    // resolves. The position covers placeholders, and loaded rows a window fill removed.
    const retainedRowId = this.retainedRowId() ?? this.retainedSubHeaderRowId();
    const loadedIndex = retainedRowId === null ? undefined : this.rowIndexById().get(retainedRowId);

    if (loadedIndex !== undefined) {
      return loadedIndex + this.rowWindowOffset();
    }

    return this.retainedCellPosition()?.logicalIndex ?? null;
  });

  private rowWindowOffset(): number {
    return this.controller()?.rowWindowOffset() ?? 0;
  }

  public constructor() {
    const host = this.elementRef.nativeElement;

    host.addEventListener('keydown', this.onKeydownCapture, true);
    host.addEventListener('click', this.onClick);
    host.addEventListener('focusin', this.onFocusIn);
    host.addEventListener('focusout', this.onFocusOut);

    this.destroyRef.onDestroy(() => {
      host.removeEventListener('keydown', this.onKeydownCapture, true);
      host.removeEventListener('click', this.onClick);
      host.removeEventListener('focusin', this.onFocusIn);
      host.removeEventListener('focusout', this.onFocusOut);
    });

    this.registerSubHeaderFocusEffect();
    this.registerPendingFocusEffect();
  }

  public connect(controller: NatTableVirtualizerController): void {
    this.controller.set(controller);
  }

  /** Returns a logical row index. */
  public prepareRowModelReset(): number | null {
    const controller = this.controller();

    this.pendingFocus.set(null);

    const subHeaderIndex = this.resolveFocusedSubHeaderIndex();

    if (subHeaderIndex !== null) {
      return subHeaderIndex;
    }

    this.retainedSubHeader.set(null);

    const activeFocus = readNatTableActiveBodyFocus(this.elementRef.nativeElement, this.state.visibleColumns().at(0)?.id);
    // A focused placeholder has no row id to follow through the reset, so it falls back to the
    // first surviving row in the same column.
    const placeholderFocus = this.readActivePlaceholderFocus();

    this.retainedCellPosition.set(null);

    if (!controller || (!activeFocus && !placeholderFocus)) {
      this.retainedRowId.set(null);

      return null;
    }

    const columnId = activeFocus?.columnId ?? placeholderFocus?.columnId ?? '';
    const targetIndex = this.resolveResetTargetIndex(activeFocus ? activeFocus.rowId : null);
    const targetRowId = targetIndex === null ? null : (this.state.bodyRows()[targetIndex]?.id ?? null);
    const logicalTargetIndex = targetIndex === null ? null : targetIndex + this.rowWindowOffset();

    this.retainedRowId.set(targetRowId);
    // A control that keeps focus sends no focusin that would set it.
    this.retainedCellPosition.set(
      logicalTargetIndex === null ? null : { logicalIndex: logicalTargetIndex, columnId, isFocused: true }
    );
    this.pendingFocus.set({
      rowIndex: logicalTargetIndex,
      columnId,
      focused: focusedElement(this.elementRef.nativeElement)
    });

    return logicalTargetIndex;
  }

  /** The sub-header itself stays mounted, and focus with it. */
  private resolveFocusedSubHeaderIndex(): number | null {
    const target = this.retainedSubHeader()?.target;
    const isFocused = target === focusedElement(this.elementRef.nativeElement);

    return target && isFocused && this.state.bodyState() === NAT_TABLE_BODY_STATE.rows ? this.focusedLogicalIndex() : null;
  }

  private readActivePlaceholderFocus(): RetainedCellPosition | null {
    const host = this.elementRef.nativeElement;
    const target = focusedElement(host);

    if (!target || !host.contains(target)) {
      return null;
    }

    const row = findOwnedNatTablePlaceholderRow(host, target);
    const cell = findOwnedNatTableCell(host, target);

    if (!row || !cell) {
      return null;
    }

    const logicalIndex = Number(row.dataset['rowIndex']);

    return Number.isInteger(logicalIndex) ? { logicalIndex, columnId: cell.dataset['columnId'] ?? '', isFocused: true } : null;
  }

  private resolveResetTargetIndex(rowId: string | null): number | null {
    if (this.state.bodyState() !== NAT_TABLE_BODY_STATE.rows || this.state.bodyRows().length === 0) {
      return null;
    }

    return rowId === null ? 0 : (this.rowIndexById().get(rowId) ?? 0);
  }

  /** Safari gives a clicked button no focus, but Tab enters the grid in its cell. */
  private readonly onClick = ({ target }: MouseEvent): void => this.keepColumnOf(target);

  private keepColumnOf(target: EventTarget | null): void {
    // The target can be in a grid inside the cell.
    const cell = findOwnedNatTableAncestor(this.elementRef.nativeElement, target, '[ngGridCell][data-column-id]');

    this.columns.keep(cell?.dataset['columnId']);
  }

  private readonly onFocusIn = (event: FocusEvent): void => {
    const host = this.elementRef.nativeElement;
    const bodyRow = findOwnedNatTableBodyRow(host, event.target);

    this.keepColumnOf(event.target);

    if (!bodyRow) {
      this.retainSubHeader(event.target);

      return;
    }

    this.retainedSubHeader.set(null);

    this.retainedRowId.set(bodyRow.dataset['rowId'] ?? null);

    const logicalIndex = Number(bodyRow.dataset['rowIndex']);
    const cell = findOwnedNatTableCell(host, event.target);

    this.retainedCellPosition.set(
      Number.isInteger(logicalIndex) && cell ? { logicalIndex, columnId: cell.dataset['columnId'] ?? '', isFocused: true } : null
    );
  };

  private retainSubHeader(target: EventTarget | null): void {
    const openingRow = findOwnedNatTableSubHeaderRow(this.elementRef.nativeElement, target)?.nextElementSibling;
    const rowId = openingRow instanceof HTMLElement ? openingRow.dataset['rowId'] : undefined;
    const item = rowId === undefined ? undefined : this.state.subHeaderItems().get(rowId);

    if (item && target instanceof HTMLElement) {
      this.retainedRowId.set(null);
      this.retainedCellPosition.set(null);
      this.retainedSubHeader.set({ id: item.id, target });
    }
  }

  private readonly onFocusOut = (event: FocusEvent): void => {
    if (!shouldClearNatTableFocusRetention(event, this.elementRef.nativeElement)) {
      return;
    }

    const { target, relatedTarget } = event;

    // Chromium also dispatches this focusout while a cell being removed is still connected. Decide
    // after the DOM update settles: a detached target was a removal, so the retention must survive
    // for the recovery effect.
    queueMicrotask(() => {
      if (target instanceof Node && !target.isConnected) {
        return;
      }

      // Focus can leave and return in one task: a long scroll moves the focused row in the DOM,
      // which drops its focus until the recovery effect restores it. The reader is still in the
      // table then, and the focused row has to stay mounted.
      const host = this.elementRef.nativeElement;

      if (host.contains(focusedElement(host))) {
        return;
      }

      // After focus went to nothing, the grid still focuses another cell, and scrolls to it, if the
      // row or sub-header unmounts now. Safari reports a click on a button this way too. Only
      // `relatedTarget` tells: while the reader tabs or clicks to another control, `activeElement`
      // is still the body here.
      if (relatedTarget === null) {
        this.retainedCellPosition.update((retained) => retained && { ...retained, isFocused: false });
        this.retainedSubHeader.update((retained) => retained && { ...retained, target: null });

        return;
      }

      this.retainedRowId.set(null);
      this.retainedCellPosition.set(null);
      this.retainedSubHeader.set(null);
    });
  };

  // eslint-disable-next-line complexity -- capture handler validates DOM focus, mounted range, viewport, and key intent before interception.
  private readonly onKeydownCapture = (event: KeyboardEvent): void => {
    const controller = this.controller();
    const target = event.target instanceof HTMLElement ? event.target : null;
    const subHeaderCell = findOwnedNatTableSubHeaderCell(this.elementRef.nativeElement, target);
    const cell = subHeaderCell ?? findOwnedNatTableCell(this.elementRef.nativeElement, target);
    const isGridFocusTarget = target !== null && cell !== null && (target === cell || this.state.isDelegatedCellControl(cell, target));

    if (!controller || !cell || !isGridFocusTarget || event.defaultPrevented) {
      return;
    }

    // The row below a sub-header is always mounted, so the grid can move there.
    if (subHeaderCell && event.key === 'ArrowDown') {
      this.columns.prepareKey(event);

      return;
    }

    // Ownership-scoped: with the focused cell in the header, a bare `closest` would find an
    // enclosing table's data row. A sub-header is placed by the row that opens its group.
    const row = findOwnedNatTableBodyRow(this.elementRef.nativeElement, subHeaderCell?.closest('tr')?.nextElementSibling ?? cell);
    const rowIndexValue = row?.dataset['rowIndex'];
    const currentRowIndex = rowIndexValue === undefined ? null : Number(rowIndexValue);
    const request = resolveNatTableVirtualNavigation({
      event,
      currentRowIndex: Number.isInteger(currentRowIndex) ? currentRowIndex : null,
      isSubHeader: subHeaderCell !== null,
      currentColumnId: cell.dataset['columnId'] ?? this.state.visibleColumns().at(0)?.id ?? '',
      firstColumnId: this.state.visibleColumns().at(0)?.id,
      lastColumnId: this.state.visibleColumns().at(-1)?.id,
      mountedRowIndexes: new Set(controller.items().map((item) => item.index)),
      rowCount: controller.rowCount(),
      rowsPerPage: this.resolveRowsPerPage(controller),
      subHeaderOffsets: this.state.subHeaderRowOffsets()
    });

    if (!request) {
      this.columns.prepareKey(event);

      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    this.pendingFocus.set({ ...request, preferHeader: request.rowIndex === null });

    if (request.rowIndex === null) {
      controller.scrollToOffset(0);
    } else {
      controller.scrollToIndex(request.rowIndex, { align: request.align });
    }
  };

  private resolveRowsPerPage(controller: NatTableVirtualizerController): number {
    const rowHeight = controller.rowHeight();
    const region = this.state.tableRegionRef()?.nativeElement;

    if (!region) {
      return 1;
    }

    const bodyStart = Math.max(0, this.layout.bodyOffset() - region.scrollTop);
    const stickyOverlay = this.state.stickyHeader() ? this.layout.stickyOverlayHeight() : 0;
    const visibleBodyHeight = region.clientHeight - Math.max(bodyStart, stickyOverlay);

    return Math.max(1, Math.floor(visibleBodyHeight / rowHeight));
  }

  /**
   * A changed window or row order can move the focused sub-header in the DOM, which drops its
   * focus. Runs before the grid, which would focus the cell and not the control inside it.
   */
  private registerSubHeaderFocusEffect(): void {
    afterRenderEffect({
      earlyRead: () => {
        this.controller()?.items();
        this.state.bodyRows();

        const target = untracked(this.retainedSubHeader)?.target;
        const { activeElement, body } = this.elementRef.nativeElement.ownerDocument;

        if (!target || (activeElement && activeElement !== body)) {
          return;
        }

        if (target.isConnected) {
          target.focus({ preventScroll: true });
        } else {
          this.retainedSubHeader.set(null);
        }
      }
    });
  }

  private registerPendingFocusEffect(): void {
    afterRenderEffect(() => {
      const controller = this.controller();
      const pendingFocus = this.pendingFocus();

      controller?.items();
      // A window fill swaps a placeholder row's DOM node for the fetched row, so the row model
      // triggers focus recovery too.
      this.state.bodyRows();

      const request = pendingFocus ?? this.resolveDroppedBodyFocus();

      if (!request) {
        return;
      }

      const cells = resolveNatTablePendingFocusCells(this.elementRef.nativeElement, request);
      const cell = cells.find((candidate) => candidate.dataset['columnId'] === request.columnId) ?? cells.at(0);

      if (cell) {
        const focused = request.focused ?? null;

        // A control in the cell keeps focus, unless it can no longer have it. If the row moved,
        // `NatMovedFocus` gives it back.
        if (focused === cell || !cell.contains(focused) || focused?.closest('[hidden], [inert], :disabled')) {
          cell.focus({ preventScroll: true });
        }

        const region = this.state.tableRegionRef()?.nativeElement;

        if (region) {
          scrollNatTableCellHorizontallyIntoView(region, cell);

          // Rows taller than `rowHeight` move the cell away from where the grid scrolled to.
          if (request.rowIndex !== null && (pendingFocus || this.wasInView(region, request.rowIndex))) {
            scrollNatTableCellVerticallyIntoView(region, cell, this.state.stickyHeader() ? this.layout.stickyOverlayHeight() : 0);
          }
        }

        this.pendingFocus.set(null);
      }
    });
  }

  /** In the rows as planned, which placeholders match. The fetched rows that replace them can be taller. */
  private wasInView(region: HTMLElement, rowIndex: number): boolean {
    const item = this.controller()
      ?.items()
      .find(({ index }) => index === rowIndex);

    if (!item) {
      return false;
    }

    const bodyTop = this.layout.bodyOffset() - region.scrollTop;
    const visibleTop = this.state.stickyHeader() ? this.layout.stickyOverlayHeight() : 0;

    return bodyTop + item.start >= visibleTop - 1 && bodyTop + item.end <= region.clientHeight + 1;
  }

  /**
   * Browsers move focus to the body without a focusout when a window fill replaces the focused
   * node. A real focusout clears the retained position, and then this stays `null`, so that focus
   * is never stolen.
   */
  private resolveDroppedBodyFocus(): PendingVirtualFocus | null {
    const retainedPosition = this.retainedCellPosition();

    if (!retainedPosition?.isFocused) {
      return null;
    }

    const { activeElement, body } = this.elementRef.nativeElement.ownerDocument;
    const focusDropped = !activeElement || activeElement === body || !activeElement.isConnected;

    if (!focusDropped) {
      return null;
    }

    const rowIndex = this.focusedLogicalIndex();

    // One-shot: a successful recovery re-arms the position through its own focusin, and a stale one
    // could steal focus from the page on a later row-model change.
    this.retainedCellPosition.set(null);

    return { rowIndex, columnId: retainedPosition.columnId };
  }
}
