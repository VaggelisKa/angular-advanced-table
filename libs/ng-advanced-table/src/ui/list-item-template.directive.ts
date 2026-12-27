import { Directive, TemplateRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatListItemTemplateContext } from '../common/list-item-template.type';
import type { ColumnDef } from '../common/table-features.type';

/**
 * The content template for a whole list item: `<ng-template natListItem let-order let-row="row">`.
 * Replaces the built-in fields, labels and field layout of `<nat-list>`. The list still owns the
 * item element, selection state, keyboard navigation and row activation.
 */
@Directive({
  selector: 'ng-template[natListItem]'
})
export class NatListItemTemplate<TData extends RowData = RowData> {
  /**
   * Typing hint only, never read at runtime: bind the column definitions
   * (`[natListItemOf]="columns"`) so that `row` gets the row type instead of `unknown`.
   */
  public readonly natListItemOf = input<readonly ColumnDef<TData, unknown>[]>();

  public readonly templateRef = inject(TemplateRef<NatListItemTemplateContext<TData>>);

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatListItemTemplate<TData>,
    context: unknown
  ): context is NatListItemTemplateContext<TData> {
    void context;

    return true;
  }
}
