export type PlainValue = string | number | boolean | bigint;

export type RowPlan = {
  readonly fields: readonly { readonly id: string }[];
  readonly fixed: object | null;
  readonly immutable: boolean;
};
