import { Component, computed, inject, input } from '@angular/core';

import { FlexRender } from '@tanstack/angular-table';
import type { RowData } from '@tanstack/angular-table';

import type { HeaderContext } from 'ng-advanced-table';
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
import type { NatTableHeaderMenuOptions } from '../../common/header-menu.type';
import {
  canPinHeaderColumn,
  canSortHeaderColumn,
  getVisibleSortPriority,
  getVisibleSortState,
  getVisibleSorting,
  hasHeaderMoveActions
} from '../../utils/header-actions-gating.util';
import {
  buildSortIndicatorContext,
  resolveMenuButtonLabel,
  resolveSortLabel,
  toAriaSort
} from '../../utils/header-actions-labels.util';
import { NatTableHeaderMenuTrigger } from '../table-header-menu/table-header-menu-trigger.directive';

@Component({
  selector: 'nat-table-header-actions',
  imports: [FlexRender, NatTableHeaderMenuTrigger],
  // Deliberately no `ngGridCellWidget` in it: the header cell never registers a widget, because the
  // content query of GridCell cannot see into this view, which flexRender creates. The directive would
  // still set tabindex="0" while its cell is active, a focus stop that swallows Tab. The table's
  // cell-interaction layer owns the keyboard model of the header instead.
  templateUrl: './table-header-actions.html',
  styleUrl: './table-header-actions.css'
})
export class NatTableHeaderActions {
  private readonly tableUiIntlConfig = inject(NAT_TABLE_CONTROLS_INTL);
  private readonly localeId = computed(() => this.locale() ?? NAT_EN_LOCALE_ID);
  private readonly tableUiIntl = computed(() => resolveNatTableControlsIntl(this.tableUiIntlConfig, this.localeId()));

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

  protected readonly menuOptions = computed<NatTableHeaderMenuOptions>(() => ({
    context: this.context(),
    label: this.label(),
    accessibilityLabels: this.resolvedAccessibilityLabels(),
    enableColumnPinActions: this.enableColumnPinActions(),
    enableColumnReorderActions: this.enableColumnReorderActions()
  }));

  private readonly resolvedAccessibilityLabels = computed(() =>
    mergeHeaderActionLabels(this.tableUiIntl().headerActions?.accessibilityLabels, this.accessibilityLabels())
  );

  protected canSort(): boolean {
    return canSortHeaderColumn(this.context().table, this.column(), this.enableSortActions());
  }

  protected canShowMenu(): boolean {
    return canPinHeaderColumn(this.menuOptions()) || hasHeaderMoveActions(this.menuOptions());
  }

  protected isAlignedEnd(): boolean {
    return this.column().columnDef.meta?.align === 'end';
  }

  // `getVisibleSorting` strips the hidden forced sub-header entry.
  protected sortState(): NatTableSortDirection {
    return getVisibleSortState(getVisibleSorting(this.context().table), this.column().id);
  }

  /**
   * A computed, not a method: FlexRender in TanStack v9 re-renders whenever its `props` object
   * changes identity, so a fresh object per pass never settled (NG0103).
   */
  protected readonly sortIndicatorContext = computed<NatTableSortIndicatorContext<RowData>>(() =>
    buildSortIndicatorContext(this.sortState(), toAriaSort(this.sortState()), this.column(), this.label())
  );

  /**
   * The label-sized button keeps pointer presses to itself so that they never start a header drag.
   * A filled button covers the whole header cell, so there the press must reach the cell. A
   * completed drag ends on the drag preview, so it never produces a sorting click.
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
    return resolveSortLabel(this.resolvedAccessibilityLabels(), this.label(), {
      ariaSort: toAriaSort(this.sortState()),
      sortPriority: this.sortPriority(),
      sortCount: getVisibleSorting(this.context().table).length
    });
  }

  protected getMenuButtonLabel(): string {
    return resolveMenuButtonLabel(this.resolvedAccessibilityLabels(), this.label());
  }

  protected column(): HeaderContext<RowData, unknown>['column'] {
    return this.context().column;
  }
}
