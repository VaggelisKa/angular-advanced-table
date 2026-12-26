export type PlainValue = string | number | boolean | bigint;

export type RowPlan = {
  /** Fields the table reads itself. Custom cells read their own row. */
  readonly values: readonly { readonly id: string }[];
  /** Whether every value can render as fixed text, and whether any of those cells needs its own styles. */
  readonly fixed: { readonly styled: boolean } | null;
  readonly immutable: boolean;
};
