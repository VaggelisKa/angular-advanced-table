import type { NatTableUserState } from './table-state.type';

export type NatTablePendingProposals = {
  readonly add: (state: NatTableUserState, keys: readonly (keyof NatTableUserState)[]) => void;
  /** `state` as the next change should see it. */
  readonly applyTo: (state: NatTableUserState) => NatTableUserState;
  /** The keys added since the last call, controlled or not. */
  readonly takeTouchedKeys: () => ReadonlySet<keyof NatTableUserState>;
};
