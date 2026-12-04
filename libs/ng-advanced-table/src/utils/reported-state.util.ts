import { DEFAULT_TABLE_STATE } from '../common/table-state.const';
import type { NatTableUserState } from '../common/table-state.type';

const USER_STATE_KEYS = Object.keys(DEFAULT_TABLE_STATE) as readonly (keyof NatTableUserState)[];

/**
 * The state a commit reports. A slice the change touched reports `next`. An
 * untouched slice reports its last reported value, unless the consumer changed
 * its control since that report (`base` is the controlled state then): a newly
 * set controlled value reports as set, and a just-released slice reports
 * `next`. So a change never re-reports a renderer's read-time view (a trimmed
 * selection), a stale value the consumer replaced, or drops a proposal for a
 * controlled slice committed earlier in the same tick.
 */
export const resolveReportedState = (
  next: NatTableUserState,
  touched: Partial<Record<keyof NatTableUserState, unknown>>,
  previous: NatTableUserState | null,
  base: Partial<NatTableUserState>,
  controlled: Partial<NatTableUserState>
): NatTableUserState => {
  if (!previous) {
    return next;
  }

  const reported: Record<string, unknown> = { ...next };

  for (const key of USER_STATE_KEYS) {
    if (touched[key] !== undefined || Object.is(base[key], controlled[key])) {
      reported[key] = touched[key] !== undefined ? next[key] : previous[key];
    } else {
      reported[key] = controlled[key] ?? next[key];
    }
  }

  return reported as NatTableUserState;
};
