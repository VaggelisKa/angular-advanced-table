import { Directive, TemplateRef, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableRowPlaceholderTemplateContext } from '../common/row-placeholder.type';

/**
 * The placeholder cell content for row slots that the table does not hold under remote windowing
 * (`remoteRowCount` on `natTableVirtualize`). Renders once per visible column of each placeholder
 * row. Without it, placeholder cells render empty.
 */
@Directive({
  selector: 'ng-template[natTableRowPlaceholder]'
})
export class NatTableRowPlaceholderTemplate<TData extends RowData = RowData> {
  public readonly templateRef = inject(TemplateRef<NatTableRowPlaceholderTemplateContext<TData>>);

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatTableRowPlaceholderTemplate<TData>,
    context: unknown
  ): context is NatTableRowPlaceholderTemplateContext<TData> {
    void context;

    return true;
  }
}
