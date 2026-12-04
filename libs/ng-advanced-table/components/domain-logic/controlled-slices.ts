import type { WritableSignal } from '@angular/core';
import { computed, linkedSignal } from '@angular/core';

import type { NatTableUserState } from 'ng-advanced-table';

import type { NatTableControlledSlices } from '../common/controlled-slices.type';
import { getControlledStateKeys, hasSameControlledState, pickControlledState } from '../utils/controlled-state.util';

/**
 * Tracks which slices of one bound half the consumer controls. The surface's
 * own echo of a committed change keeps the keys, and so does a consumer value
 * derived from the echo (`{ ...query, sorting }`) for the slices it carries
 * over unchanged, so writing the half back never turns every slice into a
 * controlled one.
 */
export const createControlledSlices = <K extends keyof NatTableUserState>(
  source: WritableSignal<Partial<Pick<NatTableUserState, K>>>,
  keys: readonly K[]
): NatTableControlledSlices => {
  let echoed: Partial<NatTableUserState> | null = null;
  const value = source as WritableSignal<Partial<NatTableUserState>>;
  const ownKeys: readonly (keyof NatTableUserState)[] = keys;

  const controlledKeys = linkedSignal<Partial<NatTableUserState>, readonly (keyof NatTableUserState)[]>({
    source: value,
    computation: (current, previous) =>
      previous && current === echoed
        ? previous.value
        : getControlledStateKeys(current, echoed, previous?.value).filter((key) => ownKeys.includes(key))
  });

  return {
    controlled: computed(() => pickControlledState(value(), controlledKeys()), { equal: hasSameControlledState }),
    echo: (next, changed): void => {
      if (!ownKeys.some((key) => changed.has(key))) {
        return;
      }

      // Changed slices come from the commit; the others keep the consumer's current value
      // when it has one, so the echo never writes back a value older than the binding.
      const current = value();

      echoed = Object.fromEntries(
        ownKeys.map((key) => [key, changed.has(key) || current[key] === undefined ? next[key] : current[key]])
      );
      value.set(echoed);
    }
  };
};
