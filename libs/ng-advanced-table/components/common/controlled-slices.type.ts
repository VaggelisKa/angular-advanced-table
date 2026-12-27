import type { Signal } from '@angular/core';

import type { NatTableUserState } from 'ng-advanced-table';

export type NatTableControlledSlices = {
  readonly controlled: Signal<Partial<NatTableUserState>>;
  /** Writes the committed values of this half back through its binding when one of them changed. */
  readonly echo: (next: NatTableUserState, changed: ReadonlySet<keyof NatTableUserState>) => void;
};
