import { Menu, MenuContent, MenuItem } from '@angular/aria/menu';
import { CdkConnectedOverlay } from '@angular/cdk/overlay';
import {
  Component,
  DestroyRef,
  EnvironmentInjector,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  output,
  viewChild,
  viewChildren
} from '@angular/core';
import type { Signal } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import { NAT_TABLE_HEADER_SCROLLER, NatTableA11yService } from 'ng-advanced-table';
import type { HeaderContext, NatTableColumnMoveDirection } from 'ng-advanced-table';

import type { NatTableHeaderMenuFocus, NatTableHeaderMenuOptions, NatTablePinSide } from '../../common/header-menu.type';
import { canMoveHeaderColumn, canPinHeaderColumn, hasHeaderMoveActions } from '../../utils/header-actions-gating.util';
import {
  resolveMenuLabel,
  resolveMoveLabel,
  resolveMoveText,
  resolvePinLabel,
  resolvePinText
} from '../../utils/header-menu-labels.util';
import { NAT_HEADER_MENU_MOVE_DIRECTIONS, NAT_HEADER_MENU_PIN_SIDES, NAT_HEADER_MENU_POSITIONS } from './table-header-menu.const';

/**
 * The open column menu. It exists only while the menu is open.
 *
 * Import this file only with `import()`, through `NatTableHeaderMenuLoader`. It
 * brings in the CDK overlay and the ARIA menu, which a table without a column
 * menu should not download.
 */
@Component({
  selector: 'nat-table-header-menu',
  imports: [Menu, MenuContent, MenuItem, CdkConnectedOverlay],
  templateUrl: './table-header-menu.html',
  styleUrl: './table-header-menu.css'
})
export class NatTableHeaderMenu {
  /** The menu button: the menu's anchor, and where focus returns. */
  public readonly trigger = input.required<HTMLElement>();
  /** A signal, so that the open menu follows a change. */
  public readonly options = input.required<Signal<NatTableHeaderMenuOptions>>();
  public readonly menuId = input.required<string>();
  public readonly initialFocus = input.required<NatTableHeaderMenuFocus>();

  /** Asks the trigger to close the menu. `true` returns focus to the trigger. */
  public readonly dismissed = output<boolean>();

  protected readonly pinSides = NAT_HEADER_MENU_PIN_SIDES;
  protected readonly moveDirections = NAT_HEADER_MENU_MOVE_DIRECTIONS;
  protected readonly positions = [...NAT_HEADER_MENU_POSITIONS];

  private readonly a11yService = inject(NatTableA11yService);
  /** Only `NatGrid` provides it; `NatTable` does not scroll to a moved header. */
  private readonly headerScroller = inject(NAT_TABLE_HEADER_SCROLLER, { optional: true });
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly menu = viewChild<Menu<string>>(Menu);
  private readonly items = viewChildren<MenuItem<string>>(MenuItem);

  public constructor() {
    // The menu renders its items after it opens and then marks one active. Focus
    // that arrives before that leaves the menu without an active item, and the
    // arrow keys do nothing.
    const initialFocus = afterRenderEffect({
      write: () => {
        if (!this.items().some((item) => item.active())) return;

        initialFocus.destroy();
        this.focusItem(this.initialFocus());
      }
    });
  }

  public focusItem(focus: NatTableHeaderMenuFocus): void {
    this.items()
      .at(focus === 'first' ? 0 : -1)
      ?.element.focus();
  }

  /** Asks the menu itself, because a lookup by id fails inside a shadow root. */
  public contains(node: Node): boolean {
    return this.menu()?.element.contains(node) ?? false;
  }

  protected canPin(): boolean {
    return canPinHeaderColumn(this.options()());
  }

  protected canMove(): boolean {
    return hasHeaderMoveActions(this.options()());
  }

  protected canMoveTo(direction: NatTableColumnMoveDirection): boolean {
    return canMoveHeaderColumn(this.options()(), direction);
  }

  protected isPinned(side: NatTablePinSide): boolean {
    return this.pinnedSide() === side;
  }

  protected column(): HeaderContext<RowData, unknown>['column'] {
    return this.options()().context.column;
  }

  protected getMenuLabel(): string {
    return resolveMenuLabel(this.options()().accessibilityLabels, this.options()().label);
  }

  protected getPinLabel(side: NatTablePinSide): string {
    return resolvePinLabel(this.options()().accessibilityLabels, this.options()().label, side, this.pinnedSide());
  }

  protected getPinText(side: NatTablePinSide): string {
    return resolvePinText(this.options()().accessibilityLabels, this.options()().label, side, this.pinnedSide());
  }

  protected getMoveLabel(direction: NatTableColumnMoveDirection): string {
    return resolveMoveLabel(this.options()().accessibilityLabels, this.options()().label, direction);
  }

  protected getMoveText(direction: NatTableColumnMoveDirection): string {
    return resolveMoveText(this.options()().accessibilityLabels, this.options()().label, direction);
  }

  protected dismiss(refocus: boolean): void {
    // Removing the open menu blurs its item and detaches the overlay.
    if (!this.destroyRef.destroyed) this.dismissed.emit(refocus);
  }

  /** Focus that goes nowhere, such as a click on the page, returns to the trigger. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;

    if (next && (this.contains(next) || this.trigger().contains(next))) return;

    this.dismiss(next === null);
  }

  protected onItemSelected(value: string): void {
    const trigger = this.trigger();

    this.dismiss(true);

    for (const side of NAT_HEADER_MENU_PIN_SIDES) {
      if (value === `pin:${side}`) this.togglePin(side);
    }

    for (const direction of NAT_HEADER_MENU_MOVE_DIRECTIONS) {
      if (value === `move:${direction}`) this.moveColumn(direction);
    }

    // Pinning or moving a column re-inserts its <th> elsewhere in the DOM, which
    // drops the focus that was just returned. The trigger moves with its column,
    // so focus it again after the render. This menu is already destroyed, so its
    // own injector can't schedule that.
    afterNextRender({ write: () => trigger.focus() }, { injector: this.environmentInjector });
  }

  private togglePin(side: NatTablePinSide): void {
    // The menu keeps physical "Pin left/right" copy; TanStack v9 pins to the
    // logical start/end regions, which match left/right in a left-to-right table.
    const position = side === 'left' ? 'start' : 'end';

    this.column().pin(this.isPinned(side) ? false : position);
  }

  private moveColumn(direction: NatTableColumnMoveDirection): void {
    if (!this.canMoveTo(direction)) return;

    const result = this.options()().context.table.options.meta?.natTableMoveColumn?.(this.column().id, direction) ?? null;

    if (result) {
      this.a11yService.announceColumnReorder(result.movingColumnId, result.zone, result.nextVisibleZoneOrder);
      // Focusing the menu button does not scroll when it never lost focus, so ask for it.
      this.headerScroller?.scrollHeaderIntoView(result.movingColumnId);
    }
  }

  private pinnedSide(): NatTablePinSide | null {
    const pinState = this.column().getIsPinned();

    if (pinState === 'start') return 'left';

    return pinState === 'end' ? 'right' : null;
  }
}
