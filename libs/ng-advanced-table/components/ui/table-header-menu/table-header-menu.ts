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

import { NatTableA11yService } from 'ng-advanced-table';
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

/** Brings in the CDK overlay and the ARIA menu, which a table without a column menu should not download. */
@Component({
  selector: 'nat-table-header-menu',
  imports: [Menu, MenuContent, MenuItem, CdkConnectedOverlay],
  templateUrl: './table-header-menu.html',
  styleUrl: './table-header-menu.css'
})
export class NatTableHeaderMenu {
  public readonly trigger = input.required<HTMLElement>();
  /** A signal, so that the open menu follows a change. */
  public readonly options = input.required<Signal<NatTableHeaderMenuOptions>>();
  public readonly menuId = input.required<string>();
  public readonly initialFocus = input.required<NatTableHeaderMenuFocus>();

  /** `true` returns focus to the trigger. */
  public readonly dismissed = output<boolean>();

  protected readonly pinSides = NAT_HEADER_MENU_PIN_SIDES;
  protected readonly moveDirections = NAT_HEADER_MENU_MOVE_DIRECTIONS;
  protected readonly positions = [...NAT_HEADER_MENU_POSITIONS];

  private readonly a11yService = inject(NatTableA11yService);
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly menu = viewChild<Menu<string>>(Menu);
  private readonly items = viewChildren<MenuItem<string>>(MenuItem);

  public constructor() {
    // The menu renders its items after it opens and then marks one active. Focus that arrives
    // before that leaves the menu without an active item, and the arrow keys do nothing.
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
    return canMoveHeaderColumn(this.options()(), this.mirror(direction));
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

  // The menu listens to `itemSelected` and not to clicks on its items: `@angular/aria` emits it on Enter
  // and Space, and never fires a click.
  protected onItemSelected(value: string): void {
    const trigger = this.trigger();

    this.dismiss(true);

    for (const side of NAT_HEADER_MENU_PIN_SIDES) {
      if (value === `pin:${side}`) this.togglePin(side);
    }

    for (const direction of NAT_HEADER_MENU_MOVE_DIRECTIONS) {
      if (value === `move:${direction}`) this.moveColumn(direction);
    }

    // Pinning or moving a column re-inserts its <th> elsewhere in the DOM, which drops the focus
    // that was just returned, so focus the trigger again after the render. This menu is already
    // destroyed, so its own injector can't schedule that.
    afterNextRender({ write: () => trigger.focus() }, { injector: this.environmentInjector });
  }

  private togglePin(side: NatTablePinSide): void {
    const position = this.mirror(side) === 'left' ? 'start' : 'end';

    this.column().pin(this.isPinned(side) ? false : position);
  }

  private moveColumn(direction: NatTableColumnMoveDirection): void {
    if (!this.canMoveTo(direction)) return;

    const result = this.options()().context.table.options.meta?.natTableMoveColumn?.(this.column().id, this.mirror(direction)) ?? null;

    if (result) {
      this.a11yService.announceColumnReorder(result.movingColumnId, result.zone, result.nextVisibleZoneOrder);
    }
  }

  private pinnedSide(): NatTablePinSide | null {
    const pinState = this.column().getIsPinned();

    return pinState ? this.mirror(pinState === 'start' ? 'left' : 'right') : null;
  }

  /**
   * The menu names sides of the screen. The table's move calls and TanStack's pinning count from the
   * first column, which is on the right in a right-to-left table.
   */
  private mirror(side: NatTablePinSide): NatTablePinSide {
    if (this.options()().context.table.options.columnResizeDirection !== 'rtl') return side;

    return side === 'left' ? 'right' : 'left';
  }
}
