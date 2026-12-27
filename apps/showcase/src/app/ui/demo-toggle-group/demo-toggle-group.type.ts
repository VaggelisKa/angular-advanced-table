export type DemoToggleOption<TValue extends string = string> = {
  readonly value: TValue;
  readonly label: string;
  readonly testId?: string;
};
