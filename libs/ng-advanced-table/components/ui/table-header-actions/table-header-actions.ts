/* eslint-disable max-lines -- header-actions component: presentational header controls plus the aria-menu keyboard and focus wiring (overlay attach, deferred-item focus, post-reorder refocus) that must live beside the overlay template it drives. */
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@angular/aria/menu';
import { OverlayModule } from '@angular/cdk/overlay';
import type { ElementRef } from '@angular/core';
import { ChangeDetectorRef, Component, Injector, afterNextRender, computed, inject, input, viewChild } from '@angular/core';

import { FlexRender } from '@tanstack/angular-table';
import type { RowData } from '@tanstack/angular-table';

import { NatTableA11yService, NatTableReorderService } from 'ng-advanced-table';
import type { HeaderContext, NatTableColumnMoveDirection } from 'ng-advanced-table';
import {
  NAT_EN_LOCALE_ID,
  NAT_TABLE_CONTROLS_INTL,
  mergeHeaderActionLabels,
  resolveNatTableControlsIntl
} from 'ng-advanced-table/locale';
import type { NatTableAccessibilityHeaderActionLabels } from 'ng-advanced-table/locale';

import type {
  NatTableHeaderRenderContent,
  NatTableSortDirection,
  NatTableSortIndicatorContent,
  NatTableSortIndicatorContext
} from '../../common/header-actions.type';
import {
  canPinColumn,
  canSortHeaderColumn,
  getVisibleSortPriority,
  getVisibleSortState,
  getVisibleSorting
} from '../../utils/header-actions-gating.util';
import {
  buildSortIndicatorContext,
  resolveMenuButtonLabel,
  resolveMenuLabel,
  resolveMoveLabel,
  resolveMoveText,
  resolvePinLabel,
  resolvePinText,
  resolveSortLabel,
  toAriaSort
} from '../../utils/header-actions-labels.util';
import type { NatTablePinSide } from '../../utils/header-actions-labels.util';
import {
  NAT_HEADER_ACTIONS_MOVE_DIRECTIONS,
  NAT_HEADER_ACTIONS_PIN_MENU_POSITIONS,
  NAT_HEADER_ACTIONS_PIN_SIDES
} from './table-header-actions.const';

@Component({
  selector: 'nat-table-header-actions',
  imports: [FlexRender, Menu, MenuContent, MenuItem, MenuTrigger, OverlayModule],
  templateUrl: './table-header-actions.html',
  styleUrl: './table-header-actions.css'
})
export class NatTableHeaderActions {
  private readonly a11yService = inject(NatTableA11yService);
  /** Only `NatGrid` provides it; `NatTable` renders these actions without it. */
  private readonly reorderService = inject(NatTableReorderService, { optional: true });
  private readonly tableUiIntlConfig = inject(NAT_TABLE_CONTROLS_INTL);
  private readonly localeId = computed(() => this.locale() ?? NAT_EN_LOCALE_ID);
  private readonly tableUiIntl = computed(() => resolveNatTableControlsIntl(this.tableUiIntlConfig, this.localeId()));

  protected readonly pinSides = NAT_HEADER_ACTIONS_PIN_SIDES;
  protected readonly moveDirections = NAT_HEADER_ACTIONS_MOVE_DIRECTIONS;
  protected readonly pinMenu = viewChild<Menu<string>>('pinMenu');
  private readonly menuOrigin = viewChild<ElementRef<HTMLElement>>('menuOrigin');
  private readonly menuTriggerRef = viewChild<MenuTrigger<string>>('menuTrigger');
  private readonly injector = inject(Injector);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  protected readonly pinMenuPositions = [...NAT_HEADER_ACTIONS_PIN_MENU_POSITIONS];

  public readonly context = input.required<HeaderContext<RowData, unknown>>();
  public readonly content = input.required<NatTableHeaderRenderContent>();
  public readonly label = input.required<string>();
  public readonly hideLabel = input(false);
  public readonly locale = input<string | undefined>(undefined);
  public readonly sortIndicator = input<NatTableSortIndicatorContent>(undefined);
  public readonly accessibilityLabels = input<NatTableAccessibilityHeaderActionLabels | undefined>(undefined);

  public readonly enableSortActions = input(true);
  public readonly enableColumnPinActions = input(true);
  public readonly enableColumnReorderActions = input(false);
  public readonly sortButtonFill = input(false);

  // `!= null` (not `!== null`) so an unset (`undefined`) indicator falls through to the default arrow.
  protected readonly hasCustomSortIndicator = computed(() => this.sortIndicator() != null);

  protected canSort(): boolean {
    return canSortHeaderColumn(this.context().table, this.column(), this.enableSortActions());
  }

  protected canPin(): boolean {
    return canPinColumn(this.column(), this.context().table.options.meta?.natTablePinningEnabled, this.enableColumnPinActions());
  }

  protected canShowMenu(): boolean {
    return this.canPin() || this.hasColumnMoveActions();
  }

  protected hasColumnMoveActions(): boolean {
    return this.enableColumnReorderActions() && (this.canMoveColumn('left') || this.canMoveColumn('right'));
  }

  protected isPinned(side?: NatTablePinSide): boolean {
    return side ? this.pinnedSide() === side : this.pinnedSide() !== null;
  }

  protected isAlignedEnd(): boolean {
    return this.column().columnDef.meta?.align === 'end';
  }

  // `getVisibleSorting` strips the hidden forced sub-header entry, so sort
  // state, priorities, and labels only ever reflect user-visible sorting.
  protected sortState(): NatTableSortDirection {
    return getVisibleSortState(getVisibleSorting(this.context().table), this.column().id);
  }

  /**
   * A computed, not a method: FlexRender in TanStack v9 re-renders whenever its
   * `props` object changes identity, so a fresh object per change-detection
   * pass re-rendered a component indicator every pass and never settled (NG0103).
   */
  protected readonly sortIndicatorContext = computed<NatTableSortIndicatorContext<RowData>>(() =>
    buildSortIndicatorContext(this.sortState(), toAriaSort(this.sortState()), this.column(), this.label())
  );

  /**
   * Single activation path for menu items. @angular/aria menus activate items
   * (Enter, Space, and pointer click) by emitting `itemSelected` with the item
   * value and closing the menu with refocus; they never fire a DOM click on the
   * item element.
   */
  /**
   * The overlay attaches its embedded view outside change detection, so under
   * zoneless CD nothing re-runs the `#pinMenu` view query or the `[menu]`
   * binding afterwards — the trigger never learns its menu exists. Worse, the
   * trigger's pending "focus the first item" intent is consumed as soon as the
   * menu resolves, which is still before the menu's deferred content has
   * rendered any items, so keyboard opens strand focus on the trigger. Mark the
   * view to complete the wiring, then re-issue the trigger's open once the
   * items have rendered so the first item receives focus.
   */
  protected onMenuOverlayAttach(): void {
    this.changeDetectorRef.markForCheck();

    afterNextRender(
      {
        write: () => {
          // One macrotask later: the menu registers its items through a
          // MutationObserver whose callback is queued behind this render task,
          // so re-opening synchronously would still find an itemless menu.
          setTimeout(() => {
            const trigger = this.menuTriggerRef();

            if (trigger?.expanded()) trigger.open();
          });
        }
      },
      { injector: this.injector }
    );
  }

  protected onMenuItemSelected(value: string): void {
    for (const side of NAT_HEADER_ACTIONS_PIN_SIDES) {
      if (value === `pin:${side}`) this.togglePin(side);
    }

    for (const direction of NAT_HEADER_ACTIONS_MOVE_DIRECTIONS) {
      if (value === `move:${direction}`) this.moveColumn(direction);
    }

    // Pinning or moving a column re-inserts its <th> elsewhere in the DOM, which
    // drops focus to <body> after the menu's own close-with-refocus. This
    // component moves with its column, so put focus back on the trigger once the
    // re-render has landed.
    afterNextRender({ write: () => this.menuOrigin()?.nativeElement.focus() }, { injector: this.injector });
  }

  protected togglePin(side: NatTablePinSide): void {
    // The menu keeps physical "Pin left/right" copy; TanStack v9 pins to the
    // logical start/end regions, which match left/right in a left-to-right table.
    const position = side === 'left' ? 'start' : 'end';

    this.column().pin(this.isPinned(side) ? false : position);
  }

  /**
   * The label-sized button keeps pointer presses to itself so they never start
   * a header drag. A filled button covers the whole header cell, so there the
   * press must reach the cell or the column could no longer be dragged to
   * reorder; a completed drag ends on the drag preview, not this button, so it
   * never produces a sorting click.
   */
  protected onSortPointerDown(event: PointerEvent): void {
    if (!this.sortButtonFill()) {
      event.stopPropagation();
    }
  }

  protected onSortClick(event: MouseEvent): void {
    this.column().toggleSorting(undefined, event.shiftKey);
  }

  protected sortPriority(): number | null {
    return getVisibleSortPriority(getVisibleSorting(this.context().table), this.column().id);
  }

  protected getSortLabel(): string {
    return resolveSortLabel(this.resolveAccessibilityLabels(), this.label(), {
      ariaSort: toAriaSort(this.sortState()),
      sortPriority: this.sortPriority(),
      sortCount: getVisibleSorting(this.context().table).length
    });
  }

  protected getPinLabel(side: NatTablePinSide): string {
    return resolvePinLabel(this.resolveAccessibilityLabels(), this.label(), side, this.pinnedSide());
  }

  protected getPinText(side: NatTablePinSide): string {
    return resolvePinText(this.resolveAccessibilityLabels(), this.label(), side, this.pinnedSide());
  }

  protected canMoveColumn(direction: NatTableColumnMoveDirection): boolean {
    return this.context().table.options.meta?.natTableCanMoveColumn?.(this.column().id, direction) ?? false;
  }

  protected moveColumn(direction: NatTableColumnMoveDirection): void {
    if (!this.canMoveColumn(direction)) return;

    const result = this.context().table.options.meta?.natTableMoveColumn?.(this.column().id, direction) ?? null;

    if (result) {
      this.a11yService.announceColumnReorder(result.movingColumnId, result.zone, result.nextVisibleZoneOrder);
      // Focusing the menu button does not scroll when it never lost focus, so ask for it.
      this.reorderService?.scrollHeaderIntoView(result.movingColumnId);
    }
  }

  protected getMoveLabel(direction: NatTableColumnMoveDirection): string {
    return resolveMoveLabel(this.resolveAccessibilityLabels(), this.label(), direction);
  }

  protected getMoveText(direction: NatTableColumnMoveDirection): string {
    return resolveMoveText(this.resolveAccessibilityLabels(), this.label(), direction);
  }

  protected getMenuButtonLabel(): string {
    return resolveMenuButtonLabel(this.resolveAccessibilityLabels(), this.label());
  }

  protected getMenuLabel(): string {
    return resolveMenuLabel(this.resolveAccessibilityLabels(), this.label());
  }

  protected column(): HeaderContext<RowData, unknown>['column'] {
    return this.context().column;
  }

  private pinnedSide(): NatTablePinSide | null {
    const pinState = this.column().getIsPinned();

    if (pinState === 'start') {
      return 'left';
    }

    return pinState === 'end' ? 'right' : null;
  }

  private resolveAccessibilityLabels(): NatTableAccessibilityHeaderActionLabels {
    return mergeHeaderActionLabels(this.tableUiIntl().headerActions?.accessibilityLabels, this.accessibilityLabels());
  }
}
