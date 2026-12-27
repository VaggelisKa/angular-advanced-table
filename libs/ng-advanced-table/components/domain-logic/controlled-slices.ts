import type { Signal } from '@angular/core';
import { computed, linkedSignal, untracked } from '@angular/core';

import type { NatTableUserState } from 'ng-advanced-table';

import type { NatTableControlledSlices } from '../common/controlled-slices.type';
import { getControlledStateKeys, hasSameControlledState, pickControlledState } from '../utils/controlled-state.util';

/**
 * Tracks which slices of one bound half the consumer controls. The surface's own echo of a
 * committed change keeps the keys, and so does a consumer value derived from the echo
 * (`{ ...query, sorting }`), so writing the half back never turns every slice into a controlled
 * one.
 *
 * The echo goes out through `emit` and never writes `source`, so that a consumer with a one-way
 * binding that does not accept a proposal keeps the table on its controlled value.
 */
export const createControlledSlices = <K extends keyof NatTableUserState>(
  source: Signal<Partial<Pick<NatTableUserState, K>>>,
  emit: (value: Partial<Pick<NatTableUserState, K>>) => void,
  keys: readonly K[]
): NatTableControlledSlices => {
  let echoed: Partial<NatTableUserState> | null = null;
  const value = source as Signal<Partial<NatTableUserState>>;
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

      // The slices that did not change keep the consumer's current value, so that the echo never
      // writes back a value older than the binding.
      const current = untracked(value);

      echoed = Object.fromEntries(
        ownKeys.map((key) => [key, changed.has(key) || current[key] === undefined ? next[key] : current[key]])
      );
      emit(echoed as Partial<Pick<NatTableUserState, K>>);
    }
  };
};
