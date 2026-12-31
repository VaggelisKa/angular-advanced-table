import type { TemplateRef } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableCellTemplateContext } from '../common/cell-template.type';
import type { NatTableValueComponent } from '../common/column-meta.type';
import type { TableColumnRenderState } from '../common/column-render.type';
import type { Column } from '../common/table-features.type';
import { cellStyle, needsCellStyle, renderedCellClasses } from './static-cell-style.util';
import type { RowPlan, StaticField } from './static-cell.type';
import type { planFixedText } from './static-cell.util';
import { isCallbackField, isPlainField } from './static-cell.util';

export type BodyColumn<TData extends RowData> = StaticField<TData> & { readonly direct: boolean; readonly colgroupOnly: boolean };

type BodyColumnSource<TData extends RowData> = {
  readonly columns: readonly Column<TData>[];
  readonly templates: ReadonlyMap<string, TemplateRef<NatTableCellTemplateContext<TData>>>;
  readonly states: Readonly<Record<string, TableColumnRenderState>>;
  readonly hasColgroup: boolean;
  /** Columns whose callback returns text. */
  readonly texts: ReadonlySet<Column<TData>>;
  readonly valueComponent?: (column: Column<TData>) => NatTableValueComponent | undefined;
};

export const createBodyColumns = <TData extends RowData>({
  columns,
  templates,
  states,
  hasColgroup,
  texts,
  valueComponent
}: BodyColumnSource<TData>): BodyColumn<TData>[] =>
  columns.map((column, index) => {
    const { id } = column;
    const template = templates.get(id);
    const state = states[id];

    const styled = needsCellStyle(state, hasColgroup, column.columnDef.meta);
    const component = template ? undefined : valueComponent?.(column);
    const direct = !template && isPlainField(column);
    const custom = !template && !component && !direct && isCallbackField(column);
    const text = texts.has(column);
    const renderedClasses = renderedCellClasses(state, custom && !styled && state.cellMaxLines !== null);

    return {
      id,
      index,
      column,
      testId: `nat-table-cell-${id}`,
      template,
      component,
      direct,
      custom,
      text,
      plain: direct && !component,
      state,
      classes: `${text ? renderedClasses : state.cellClassMap} is-plain`,
      renderedClasses,
      styled,
      // Unused here. A class that extends the table can read it.
      colgroupOnly: !styled,
      style: styled ? cellStyle(state) : null,
      tone: column.columnDef.meta?.cellTone
    };
  });

type BodyRowPlan<TData extends RowData> = {
  fields: BodyColumn<TData>[];
  values: BodyColumn<TData>[] & RowPlan['values'];
  texts: Set<Column<RowData>> | null;
  locale: string;
  fixed: ReturnType<typeof planFixedText<BodyColumn<TData>>>;
  immutable: boolean;
};

type BodyRowPlanOptions = {
  readonly components: boolean;
  readonly locale: string;
  readonly immutable?: boolean;
  /** Rows with fixed slots are faster, but replace the element of a cell when its content or place changes. */
  readonly planFixed?: typeof planFixedText;
};

export const createRowPlan = <TData extends RowData>(
  fields: BodyColumn<TData>[],
  { components, locale, immutable = false, planFixed }: BodyRowPlanOptions
): BodyRowPlan<TData> | null => {
  // Only component rows can skip their template and still reach custom cells that show more than text.
  if (!fields.every((field) => field.direct || (field.span ?? (field.custom && (components || field.text))))) return null;

  const values = fields.filter((field) => field.direct || field.text) as typeof fields & RowPlan['values'];

  // A custom cell can show a record that changed in place, so keep reading its plain neighbors
  // too.
  const texts = (values as RowPlan['values']).filter(({ text }) => text).map(({ column }) => column);

  return {
    fields,
    values,
    texts: texts.length ? new Set(texts) : null,
    locale,
    fixed: components ? null : (planFixed?.(fields) ?? null),
    immutable: immutable && !texts.length && values.length === fields.length
  };
};

const FIELD_KEYS = ['span', 'column', 'text', 'state', 'styled', 'component', 'custom'] as const;

/**
 * The field array can change on each data update, but its per-column state is stable until the
 * definition, layout or sort indicator changes.
 */
export const isSameRowPlan = <TData extends RowData>(a: BodyRowPlan<TData> | null, b: BodyRowPlan<TData> | null): boolean => {
  if (!a || !b) return a === b;

  return (
    a.immutable === b.immutable &&
    a.locale === b.locale &&
    a.fields.length === b.fields.length &&
    a.fields.every((field, index) => FIELD_KEYS.every((key) => field[key] === b.fields[index][key]))
  );
};
