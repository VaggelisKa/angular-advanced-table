import type { LIST_STATE_VIEWS } from './list-state.const';

export type NatListStateKey = keyof typeof LIST_STATE_VIEWS;

export type NatListStateView = {
  readonly className: string;
  readonly testId: string;
  readonly state: NatListStateKey;
  readonly message: string;
};
