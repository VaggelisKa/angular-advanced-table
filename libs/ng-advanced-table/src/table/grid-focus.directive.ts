import { Directionality } from '@angular/cdk/bidi';
import type { DoCheck } from '@angular/core';
import { Directive, ElementRef, afterEveryRender, inject, signal } from '@angular/core';

import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { handleCellInteractionFocusIn, handleCellInteractionKeydown } from '../cell-interaction/utils/cell-interaction.util';
import { NatTableService } from '../domain-logic/table.service';
import { hasModifier, hasNoFocus, setActive } from './grid-focus.util';
import type { GridStop } from './grid-position.util';
import { columnOf, gridRows, lastStop, ownCell, resolveGridKey, stopAt } from './grid-position.util';

/**
 * The keyboard model of `ngGrid` from `@angular/aria`, with one directive for the table instead of
 * one for each cell. The cells still have the attributes that styles and test harnesses look for.
 */
@Directive({
  selector: 'table[natGridFocus]',
  exportAs: 'natGridFocus',
  host: {
    role: 'grid',
    tabindex: '0',
    '(keydown)': 'onKeydown($event)',
    '(click)': 'onClick($event)',
    '(focusin)': 'onFocusIn($event)',
    '(focusout)': 'onFocusOut($event)'
  }
})
export class NatGridFocus implements DoCheck {
  private readonly table = inject<ElementRef<HTMLTableElement>>(ElementRef).nativeElement;
  private readonly directionality = inject(Directionality);
  private readonly natTableService = inject(NatTableService);
  private readonly mousePress = inject(NatTableMousePress);

  /** The only cell in the tab order. */
  public readonly activeCell = signal<HTMLTableCellElement | null>(null);

  private row: HTMLTableRowElement | null = null;
  private rowIndex = 0;
  private column = 0;
  /** One render can check the grid more than once, and only the first time are the old rows still there. */
  private isPositionRead = false;
  /** Until then the first header cell stays the active one. */
  private isUsed = false;
  /** The element with focus. Stays set if it is removed in Safari, where nothing reports that. */
  private focused: Element | null = null;
  /** What focus left for nothing since the last render, which also happens if it is removed or moved. */
  private dropped: Element | null = null;
  /** Takes over from a focused cell whose row went away. */
  private otherRowCell: HTMLTableCellElement | null = null;

  public constructor() {
    afterEveryRender({ write: () => this.keepActiveCell(), read: () => this.focusOtherRow() });
  }

  /** Comes before the rows change, so the place of a cell that is about to go is still known. */
  public ngDoCheck(): void {
    if (!this.isUsed || this.isPositionRead) return;

    this.readPosition();
    this.isPositionRead = true;
  }

  /** A data row calls it first: its own keys must not get one that enters or leaves a cell. */
  public handleCellKeydown(event: KeyboardEvent): boolean {
    return handleCellInteractionKeydown(event, this.natTableService.keyboard().cellInteraction);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.handleCellKeydown(event)) return;

    this.isUsed = true;
    this.readPosition();

    if (!this.activeCell() || hasModifier(event)) return;

    const { rowIndex, column } = this;
    const place = { rows: gridRows(this.table), row: rowIndex, column };
    const stop = resolveGridKey(event, place, this.directionality.value === 'rtl');

    if (stop === undefined) return;

    event.preventDefault();
    event.stopPropagation();

    if (stop) this.moveTo(stop);
  }

  protected onClick(event: MouseEvent): void {
    this.isUsed = true;

    if (event.ctrlKey || hasModifier(event)) return;

    const stop = this.findOtherStop(event);

    if (stop) this.moveTo(stop);
  }

  protected onFocusIn(event: FocusEvent): void {
    this.isUsed = true;
    this.focused = event.target as Element;
    this.dropped = null;

    const stop = this.findOtherStop(event);

    if (stop) this.activate(stop);

    // Last, because it can move focus on to a control in the cell.
    handleCellInteractionFocusIn(event, { preventScroll: this.mousePress.isMovingFocus });
  }

  protected onFocusOut({ relatedTarget, target }: FocusEvent): void {
    if (relatedTarget instanceof Node && this.table.contains(relatedTarget)) return;

    this.focused = null;
    this.dropped = relatedTarget ? null : (target as Element);
  }

  private findOtherStop({ target }: Event): GridStop | null {
    const cell = ownCell(this.table, target);

    return cell && cell !== this.activeCell() ? { cell, column: columnOf(cell) } : null;
  }

  private moveTo(stop: GridStop): void {
    this.activate(stop);

    if (this.focused && !stop.cell.matches(':focus-within')) stop.cell.focus();
  }

  private activate(stop: GridStop | null | undefined): void {
    const previous = this.activeCell();
    const cell = stop?.cell ?? null;

    this.column = stop?.column ?? 0;
    this.isPositionRead = false;

    if (cell === previous) return;

    setActive(previous, false);
    setActive(cell, true);
    // Without cells, the table itself is the tab stop.
    this.table.tabIndex = cell ? -1 : 0;
    this.activeCell.set(cell);
  }

  private readPosition(): void {
    const cell = this.activeCell();
    const row = cell?.closest('tr');

    if (!cell || !row || !this.table.contains(row)) return;

    this.row = row;
    this.rowIndex = gridRows(this.table).indexOf(row);

    if (stopAt(row, this.column)?.cell !== cell) this.column = columnOf(cell);
  }

  private keepActiveCell(): void {
    const cell = this.activeCell();
    const lost = this.takeLostFocus();

    this.isPositionRead = false;

    if (!this.isUsed) this.activateFirstCell();
    else if (!cell?.isConnected) this.replaceActiveCell(lost);
    else if (this.isLeftBehind(cell, lost)) cell.focus();
  }

  /** What had focus, if nothing has it now. */
  private takeLostFocus(): Element | null {
    const lost = this.focused?.isConnected === false ? this.focused : this.dropped;

    this.dropped = null;

    if (!lost) return null;

    this.focused = null;

    return hasNoFocus(this.table) ? lost : null;
  }

  private activateFirstCell(): void {
    const cell = this.table.querySelector<HTMLTableCellElement>('[ngGridCell]');

    this.activate(cell && { cell, column: 0 });
  }

  /** The new cell is in the same row if that is still there, or else in the same place, or as close as the table still goes. */
  private replaceActiveCell(lost: Element | null): void {
    const rows = gridRows(this.table);
    const ownRow = rows.find((row) => row === this.row);
    const row = ownRow ?? rows.at(Math.min(this.rowIndex, rows.length - 1));
    const stop = row && (stopAt(row, this.column) ?? lastStop(row));

    this.activate(stop);

    if (!stop || (this.focused !== this.table && lost?.isConnected !== false)) return;

    if (ownRow) stop.cell.focus({ preventScroll: true });
    else this.otherRowCell = stop.cell;
  }

  /** Virtual scrolling goes first, in the phase before: it knows which row the reader was on. */
  private focusOtherRow(): void {
    // The reader may have scrolled away, and then the old cell was out of view as well.
    if (this.otherRowCell && hasNoFocus(this.table)) this.otherRowCell.focus({ preventScroll: true });

    this.otherRowCell = null;
  }

  private isLeftBehind(cell: HTMLTableCellElement, lost: Element | null): boolean {
    // A header leaves the table while it is dragged. Tab continues from it after the drop.
    if (!this.table.contains(cell)) return cell.contains(lost);

    // Such as an editor that closes on Enter, after which its row is sorted. In a cell that stays in
    // place, the control may have closed because focus went elsewhere on purpose.
    return lost?.isConnected === false && this.hasMoved();
  }

  private hasMoved(): boolean {
    const { rowIndex, column } = this;

    this.readPosition();

    return rowIndex !== this.rowIndex || column !== this.column;
  }
}
