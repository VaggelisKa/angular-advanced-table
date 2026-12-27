export type DemoFact = {
  readonly label: string;
  readonly value: string;
  /** Applied to the value cell, with a `-label` suffixed variant on the label cell. */
  readonly testId?: string;
};
