import type { Signal } from '@angular/core';
import { effect, untracked } from '@angular/core';

import type { NatTablePendingProposals } from '../common/pending-proposals.type';
import type { NatTableUserState } from '../common/table-state.type';

/**
 * Remembers what was proposed for the controlled slices until the initiator had the chance to
 * answer, so that a change made before that builds on the proposal instead of replacing it. After
 * that only the controlled value counts, also when the initiator ignored the proposal.
 *
 * Call it in the injection context.
 */
export const createPendingProposals = (
  controlledState: Signal<Partial<NatTableUserState>>,
  reported: Signal<unknown>
): NatTablePendingProposals => {
  const proposals = new Map<keyof NatTableUserState, { readonly base: unknown; readonly value: unknown }>();
  let touchedKeys = new Set<keyof NatTableUserState>();

  effect(() => {
    reported();
    proposals.clear();
  });

  return {
    add: (state, keys): void => {
      const controlled = untracked(controlledState);

      for (const key of keys) {
        touchedKeys.add(key);

        if (controlled[key] !== undefined) {
          proposals.set(key, { base: controlled[key], value: state[key] });
        }
      }
    },
    applyTo: (state): NatTableUserState => {
      const controlled = untracked(controlledState);
      const applied: Record<string, unknown> = { ...state };

      for (const [key, { base, value }] of proposals) {
        if (Object.is(controlled[key], base)) {
          applied[key] = value;
        }
      }

      return applied as NatTableUserState;
    },
    takeTouchedKeys: (): ReadonlySet<keyof NatTableUserState> => {
      const taken = touchedKeys;

      touchedKeys = new Set();

      return taken;
    }
  };
};
