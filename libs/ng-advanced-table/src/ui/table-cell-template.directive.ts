import { Directive, TemplateRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableColumnId, NatTableColumnValue } from '../common/cell-template-inference.type';
import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { ColumnDef } from '../common/table-features.type';

/**
 * The content template for one column's body cells:
 * `<ng-template natTableCell="status" let-status let-row="row">`. Replaces what the column
 * definition's `cell` would render in `<nat-grid>`, `<nat-table>` or `<nat-list>`. The renderer
 * still owns the cell element and its layout, tone and interaction attributes.
 *
 * Bind the column definitions with `[natTableCellOf]="columns"` to type the context. Declare the
 * columns with `natTableColumns<Row>()([...])` to keep literal ids and the row type, which also
 * rejects unknown ids. Otherwise the value is `unknown`.
 */
@Directive({
  selector: 'ng-template[natTableCell]'
})
export class NatTableCellTemplate<
  TData extends RowData = RowData,
  TColumns extends readonly ColumnDef<TData, unknown>[] = readonly ColumnDef<TData, unknown>[],
  TId extends NatTableColumnId<TColumns> = NatTableColumnId<TColumns>
> {
  /** Id of the column whose body cells this template renders. */
  public readonly columnId = input.required<TId>({ alias: 'natTableCell' });
  /** Typing hint only, never read at runtime: the column definitions the template's context is typed from. */
  public readonly natTableCellOf = input<TColumns & readonly ColumnDef<TData, unknown>[]>();

  public readonly templateRef = inject(TemplateRef<NatTableCellTemplateContext<TData, NatTableColumnValue<TData, TColumns, TId>>>);

  public static ngTemplateContextGuard<
    TData extends RowData,
    TColumns extends readonly ColumnDef<TData, unknown>[],
    TId extends NatTableColumnId<TColumns>
  >(
    _directive: NatTableCellTemplate<TData, TColumns, TId>,
    context: unknown
  ): context is NatTableCellTemplateContext<TData, NatTableColumnValue<TData, TColumns, TId>> {
    void context;

    return true;
  }
}
