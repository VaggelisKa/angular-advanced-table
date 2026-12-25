export type PlainValue = string | number | boolean | bigint;

export type RowPlan = {
  /** Fields the table reads itself. Custom cells read their own row. */
  readonly values: readonly { readonly id: string }[];
  readonly fixed: object | null;
  readonly immutable: boolean;
};
