import type { Signal } from '@angular/core';

import type { NatTableUserState } from 'ng-advanced-table';

/** One two-way bound half of the surface state (`[(query)]` or `[(state)]`). */
export type NatTableControlledSlices = {
  /** The slices of this half the consumer controls, with their latest values. */
  readonly controlled: Signal<Partial<NatTableUserState>>;
  /** Writes the committed values of this half back through its binding when one of them changed. */
  readonly echo: (next: NatTableUserState, changed: ReadonlySet<keyof NatTableUserState>) => void;
};
