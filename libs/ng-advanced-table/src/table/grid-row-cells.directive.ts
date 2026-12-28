import type { DoCheck, EmbeddedViewRef } from '@angular/core';
import { Directive, TemplateRef, ViewContainerRef, inject, input } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { CellContext, ColumnDef, Row } from '../common/table-features.type';
import type { NatTableCellErrorHost } from '../domain-logic/table-cell-errors.service';
import { reportCellError } from '../domain-logic/table-cell-errors.service';
import type { PlainValue } from '../static-table/static-cell.type';
import { readStaticCell } from '../static-table/static-cell.util';
import { matchCells, newViewIndex, placeCells } from '../utils/cell-views.util';

/** A new object means that every cell in the column needs a check. */
export type NatGridField<TData extends RowData> = {
  readonly id: string;
  readonly testId: string;
  readonly state: TableColumnRenderState;
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  readonly plain: boolean;
  readonly cell: ColumnDef<TData>['cell'];
  readonly renderer: ColumnDef<TData>['cell'];
};

/** Lets a cell stay blank when its callback throws, so that the other cells still update. */
export const guardCellRenderer = <TData extends RowData>(
  cell: ColumnDef<TData>['cell'],
  host: NatTableCellErrorHost
): ColumnDef<TData>['cell'] =>
  typeof cell === 'function'
    ? (context): unknown => {
        try {
          return cell(context) as unknown;
        } catch (error) {
          reportCellError(host, context.row, context.column.id, error);

          return null;
        }
      }
    : cell;

/**
 * The renderer lasts as long as the cell definition: `flexRender` replaces the content of a cell
 * that gets another one.
 */
export const reuseGridFields = <TData extends RowData>(
  fields: readonly NatGridField<TData>[],
  previous: readonly NatGridField<TData>[]
): readonly NatGridField<TData>[] => {
  const known = new Map(previous.map((field) => [field.id, field]));
  const next = fields.map((field) => {
    const same = known.get(field.id);

    if (!same || same.cell !== field.cell) return field;

    return same.state === field.state && same.template === field.template && same.plain === field.plain
      ? same
      : { ...field, renderer: same.renderer };
  });

  return next.length === previous.length && next.every((field, index) => field === previous[index]) ? previous : next;
};

/**
 * A cell with a renderer is always checked, because a renderer can read anything. `NatGridFocus`
 * writes the focus state to the element itself, so it also reaches a skipped view.
 */
export class NatGridCell<TData extends RowData> {
  public context: CellContext<TData> | null = null;
  public view?: EmbeddedViewRef<unknown>;
  public skipped = false;

  private text: PlainValue = '';
  /** A pass that fails before it reaches the view leaves this unset. */
  private rendered: PlainValue | null = null;
  private position = 0;

  public constructor(public field: NatGridField<TData>) {}

  public update(row: Row<TData>, field: NatGridField<TData>, host: NatTableCellErrorHost): void {
    const content = readStaticCell(row, field, false, host);

    if (typeof content === 'object') {
      this.context = content;
      this.text = '';
      this.rendered = null;
    } else {
      this.context = null;
      this.text = content;
    }

    if (field !== this.field) {
      this.field = field;
      this.rendered = null;
    }

    const skip = Object.is(this.text, this.rendered);

    if (skip === this.skipped) return;

    if (skip) this.view?.detach();
    else this.view?.reattach();

    this.skipped = skip;
  }

  /** Counts from 1. Writes to the element itself, because a binding would not reach a skipped view. */
  public moveTo(position: number): void {
    if (position === this.position) return;

    this.position = position;
    (this.view?.rootNodes[0] as HTMLElement).setAttribute('aria-colindex', `${position}`);
  }

  /**
   * Call it from the cell's own view only: the cell counts as rendered from then on. The spaces
   * match the output of a text renderer.
   */
  public renderText(): string {
    if (this.context) return '';

    this.rendered = this.text;

    return ` ${this.text} `;
  }
}

type NatGridCellTemplateContext<TData extends RowData> = { $implicit: NatGridCell<TData> };

@Directive({ selector: 'ng-template[natGridRowHeader]' })
export class NatGridRowHeader<TData extends RowData> {
  public readonly natGridRowHeader = input.required<Row<TData>>();

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatGridRowHeader<TData>,
    _context: unknown
  ): _context is NatGridCellTemplateContext<TData> {
    void _directive;
    void _context;

    return true;
  }
}

/**
 * Each cell is a single view: `@for` around an `@if` for the row header would add a view and an
 * anchor node to every cell.
 */
@Directive({ selector: 'ng-template[natGridRowCells]' })
export class NatGridRowCells<TData extends RowData> implements DoCheck {
  public readonly natGridRowCells = input.required<Row<TData>>();
  public readonly fields = input.required<readonly NatGridField<TData>[]>();
  public readonly rowHeader = input.required<TemplateRef<NatGridCellTemplateContext<TData>>>();

  private readonly container = inject(ViewContainerRef);
  private readonly template = inject<TemplateRef<NatGridCellTemplateContext<TData>>>(TemplateRef);
  private arranged: readonly NatGridField<TData>[] = [];
  private cells: NatGridCell<TData>[] = [];

  public static ngTemplateContextGuard<TData extends RowData>(
    _directive: NatGridRowCells<TData>,
    _context: unknown
  ): _context is NatGridCellTemplateContext<TData> {
    void _directive;
    void _context;

    return true;
  }

  public ngDoCheck(): void {
    const row = this.natGridRowCells();
    const fields = this.fields();

    if (fields !== this.arranged) {
      this.arrange(fields);
      this.arranged = fields;
    }

    for (const [index, cell] of this.cells.entries()) cell.update(row, fields[index], this.container);
  }

  private arrange(fields: readonly NatGridField<TData>[]): void {
    const { cells, unused } = matchCells(fields, this.cells, (field) => new NatGridCell(field));

    for (const { view } of unused) view?.destroy();

    placeCells(this.container, this.cells, cells);
    this.cells = cells;
    cells.forEach((cell, index) => {
      cell.view ??= this.container.createEmbeddedView(
        cell.field.state.rowHeader ? this.rowHeader() : this.template,
        { $implicit: cell },
        { index: newViewIndex(this.container, cells, index) }
      );
      cell.moveTo(index + 1);
    });
  }
}
