import { Directive, TemplateRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableColumnId, NatTableColumnValue } from '../common/cell-template-inference.type';
import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { ColumnDef } from '../common/table-features.type';

/**
 * Captures the content template for one column's body cells, keyed by column
 * id: `<ng-template natTableCell="status" let-status let-row="row">`. Projected
 * into `<nat-table>`, `<nat-table-static>`, or `<nat-list>`, it replaces what
 * the column definition's `cell` would render; the cell element and its layout,
 * tone, and interaction attributes stay owned by the renderer.
 *
 * Bind the column definitions with `[natTableCellOf]="columns"` to type the
 * context: `row` gets the row type, and the value, `column`, and `cell` get the
 * column's value type when it can be inferred. Declare the columns with
 * `natTableColumns<Row>()([...])` to keep literal ids and the row type, which
 * also rejects unknown ids. Otherwise the value is `unknown`.
 */
@Directive({
  selector: 'ng-template[natTableCell]'
})
export class NatTableCellTemplate<
  TData extends RowData = RowData,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns of mixed value types, as in TanStack.
  TColumns extends readonly ColumnDef<TData, any>[] = readonly ColumnDef<TData, any>[],
  TId extends NatTableColumnId<TColumns> = NatTableColumnId<TColumns>
> {
  /** Id of the column whose body cells this template renders. */
  public readonly columnId = input.required<TId>({ alias: 'natTableCell' });
  /** Typing hint only: the column definitions the template's context is typed from. Never read at runtime. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see the class type parameters.
  public readonly natTableCellOf = input<TColumns & readonly ColumnDef<TData, any>[]>();

  public readonly templateRef = inject(TemplateRef<NatTableCellTemplateContext<TData, NatTableColumnValue<TData, TColumns, TId>>>);

  public static ngTemplateContextGuard<
    TData extends RowData,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see the class type parameters.
    TColumns extends readonly ColumnDef<TData, any>[],
    TId extends NatTableColumnId<TColumns>
  >(
    _directive: NatTableCellTemplate<TData, TColumns, TId>,
    context: unknown
  ): context is NatTableCellTemplateContext<TData, NatTableColumnValue<TData, TColumns, TId>> {
    // `context` is the subject of this type predicate; the runtime guard always
    // narrows. `void` marks it intentionally unused without an eslint-disable.
    void context;

    return true;
  }
}
