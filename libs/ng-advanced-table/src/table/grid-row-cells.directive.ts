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

/** What a body column contributes to its cells. A new object means that every cell in the column needs a check. */
export type NatGridField<TData extends RowData> = {
  readonly id: string;
  readonly testId: string;
  readonly state: TableColumnRenderState;
  /** Projected `natTableCell` template, or `undefined` for the column definition's own cell. */
  readonly template: TemplateRef<NatTableCellTemplateContext<TData>> | undefined;
  /** Primitive values render as text, with no cell renderer. */
  readonly plain: boolean;
  /** The column definition's own cell. */
  readonly cell: ColumnDef<TData>['cell'];
  /** What draws `cell`, without letting its errors out. */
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

/** Keeps the previous object of every column that looks the same, and the previous array when all of them do. */
export const reuseGridFields = <TData extends RowData>(
  fields: readonly NatGridField<TData>[],
  previous: readonly NatGridField<TData>[]
): readonly NatGridField<TData>[] => {
  const known = new Map(previous.map((field) => [field.id, field]));
  const next = fields.map((field) => {
    const same = known.get(field.id);

    return same?.state === field.state && same.template === field.template && same.plain === field.plain && same.cell === field.cell
      ? same
      : field;
  });

  return next.length === previous.length && next.every((field, index) => field === previous[index]) ? previous : next;
};

/**
 * One body cell and its view. Change detection skips a text cell while its
 * value and column stay the same. It always checks a cell with a renderer,
 * because a renderer can read anything. Focus and `aria-*` state come from the
 * Aria directives' own render effects, which also run for a skipped view.
 */
export class NatGridCell<TData extends RowData> {
  /** Context for the cell's renderer, or `null` for a text cell. */
  public context: CellContext<TData> | null = null;
  public view?: EmbeddedViewRef<unknown>;
  public skipped = false;

  private text: PlainValue = '';
  /** Text that the view last rendered. A pass that fails before it reaches the view leaves this unset. */
  private rendered: PlainValue | null = null;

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

  /**
   * Reads the text for the cell's own view, and only there: the cell counts as
   * rendered from then on. The spaces match the output of a text renderer.
   */
  public renderText(): string {
    if (this.context) return '';

    this.rendered = this.text;

    return ` ${this.text} `;
  }
}

/** Context of the templates that render a body cell. */
type NatGridCellTemplateContext<TData extends RowData> = { $implicit: NatGridCell<TData> };

/** Types the template of a row header cell, which `NatGridRowCells` renders. */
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
 * Renders the cells of one grid row, each in a single view. `@for` around an
 * `@if` for the row header would add a view and an anchor node to every cell,
 * and would check all of them whenever the row is checked.
 */
@Directive({ selector: 'ng-template[natGridRowCells]' })
export class NatGridRowCells<TData extends RowData> implements DoCheck {
  public readonly natGridRowCells = input.required<Row<TData>>();
  public readonly fields = input.required<readonly NatGridField<TData>[]>();
  /** Template for row header cells. The directive's own template renders the data cells. */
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

  /** Matches the views to the columns. Detaching a view blurs a control in it, so views that keep their place stay put. */
  private arrange(fields: readonly NatGridField<TData>[]): void {
    // Each cell is used once, even if two column definitions share an id.
    const unused = new Set(this.cells);
    const cells = fields.map((field) => {
      for (const cell of unused) {
        if (cell.field.id === field.id && cell.field.state.rowHeader === field.state.rowHeader) {
          unused.delete(cell);

          return cell;
        }
      }

      return new NatGridCell(field);
    });

    for (const { view } of unused) view?.destroy();

    this.cells = cells;
    cells.forEach((cell, index) => {
      const { view } = cell;

      if (!view) {
        const template = cell.field.state.rowHeader ? this.rowHeader() : this.template;

        cell.view = this.container.createEmbeddedView(template, { $implicit: cell }, { index });

        return;
      }

      // The cell in this place moved back. Take it out instead of moving every cell after it.
      if (this.container.get(index + 1) === view) this.container.detach(index);

      if (this.container.get(index) !== view) {
        this.container.insert(view, index);
        // Angular checks an inserted view again.
        cell.skipped = false;
      }
    });
  }
}
