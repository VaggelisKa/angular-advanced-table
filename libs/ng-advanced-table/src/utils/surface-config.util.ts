import { hasNatTableStateValueChanged } from './table-state-value-equality.util';
import type { NatTableMode, NatTableModeConfiguration } from '../common/table-state.type';
import { STRUCTURAL_KEYS } from '../common/table-surface-config.const';
import type { NatTableSurfaceConfig } from '../common/table-surface-config.type';

export const hasConfigValueChanged = (key: keyof NatTableSurfaceConfig, current: unknown, next: unknown): boolean =>
  STRUCTURAL_KEYS.has(key) ? hasNatTableStateValueChanged(current, next) : !Object.is(current, next);

export const isManualMode = (mode: NatTableMode | NatTableModeConfiguration, concern: keyof NatTableModeConfiguration): boolean =>
  typeof mode === 'string' ? mode === 'manual' : mode[concern] === 'manual';
