import type { NatTableUserState } from 'ng-advanced-table';

/**
 * Slice keys the consumer controls: the keys it gave a value for. When the
 * value is derived from the surface's own echo (it still has every echoed key,
 * as a spread `{ ...echo, sorting }` or `{ ...echo, sorting: undefined }` does),
 * a slice carried over unchanged keeps its previous status, so only the slices
 * the consumer actually set, or already controlled, count, and a slice set to
 * `undefined` is released. Any other value controls every key it defines.
 */
export const getControlledStateKeys = (
  state: Partial<NatTableUserState>,
  echoed: Partial<NatTableUserState> | null = null,
  previousKeys: readonly (keyof NatTableUserState)[] = []
): readonly (keyof NatTableUserState)[] => {
  // `in`, not `!== undefined`: a spread that clears one slice is still derived from the echo.
  const derived = echoed !== null && Object.keys(echoed).every((key) => key in state);

  return (Object.keys(state) as (keyof NatTableUserState)[]).filter(
    (key) => state[key] !== undefined && (!derived || previousKeys.includes(key) || !Object.is(state[key], echoed[key]))
  );
};

/** The controlled slices of `state`, by key. */
export const pickControlledState = (
  state: Partial<NatTableUserState>,
  keys: readonly (keyof NatTableUserState)[]
): Partial<NatTableUserState> => Object.fromEntries(keys.map((key) => [key, state[key]]));

/** Same keys and the same slice references, so an unrelated echo keeps downstream computeds stable. */
export const hasSameControlledState = (a: Partial<NatTableUserState>, b: Partial<NatTableUserState>): boolean => {
  const keys = Object.keys(a) as (keyof NatTableUserState)[];

  return keys.length === Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]));
};
