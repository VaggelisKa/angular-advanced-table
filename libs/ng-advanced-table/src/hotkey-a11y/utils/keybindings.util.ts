import { DEFAULT_NAT_TABLE_KEYBINDINGS } from '../common/keybindings.const';
import type { NatTableKeybindings, NatTableKeyboard, NatTableShortcut, NatTableShortcutValue } from '../common/keybindings.type';
import { areShortcutValuesOverlapping, isSpaceShortcutKey, matchShortcutValue, normalizeShortcutValue } from './shortcut-parsing.util';

export const mergeNatTableKeybindings = (...configs: NatTableKeybindings[]): Required<NatTableKeybindings> => {
  const keys = Object.keys(DEFAULT_NAT_TABLE_KEYBINDINGS) as (keyof NatTableKeybindings)[];

  const entries = keys.map((key): [keyof NatTableKeybindings, NatTableShortcutValue] => {
    for (const config of configs) {
      if (config[key] !== undefined) return [key, config[key]];
    }

    return [key, DEFAULT_NAT_TABLE_KEYBINDINGS[key]];
  });

  return Object.fromEntries(entries) as Required<NatTableKeybindings>;
};

const serializeSingleShortcut = (norm: NatTableShortcut): string => {
  const parts: string[] = [];

  if (norm.altKey) parts.push('Alt');

  if (norm.ctrlKey) parts.push('Control');

  if (norm.metaKey) parts.push('Meta');

  if (norm.shiftKey) parts.push('Shift');

  parts.push(isSpaceShortcutKey(norm.key) ? 'Space' : norm.key);

  return parts.join('+');
};

export const serializeShortcutValue = (value: NatTableShortcutValue | undefined): string =>
  [...new Set(normalizeShortcutValue(value).map((shortcut) => serializeSingleShortcut(shortcut)))].filter(Boolean).join(' ');

export const validateKeybindings = (bindings: Required<NatTableKeybindings>): string[] => {
  const warnings: string[] = [];
  const keys = Object.keys(bindings) as (keyof NatTableKeybindings)[];

  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const keyA = keys[i];
      const keyB = keys[j];

      // These operate at different focus contexts, so they can share a shortcut like 'Enter'.
      if ((keyA === 'rowActivate' && keyB === 'cellEnterControl') || (keyA === 'cellEnterControl' && keyB === 'rowActivate')) {
        continue;
      }

      if (areShortcutValuesOverlapping(bindings[keyA], bindings[keyB])) {
        warnings.push(`Action '${keyA}' and Action '${keyB}' share overlapping shortcut combinations.`);
      }
    }
  }

  return warnings;
};

export const createNatTableKeyboard = (keybindings: Required<NatTableKeybindings>): NatTableKeyboard => ({
  cellInteraction: {
    enter: (event: KeyboardEvent): boolean => matchShortcutValue(event, keybindings.cellEnterControl),
    exit: (event: KeyboardEvent): boolean => matchShortcutValue(event, keybindings.cellExitControl),
    next: (event: KeyboardEvent): boolean => matchShortcutValue(event, keybindings.cellTabNextControl),
    previous: (event: KeyboardEvent): boolean => matchShortcutValue(event, keybindings.cellTabPrevControl)
  },
  rowActivate: (event: KeyboardEvent): boolean => matchShortcutValue(event, keybindings.rowActivate),
  columnReorderDirection: (event: KeyboardEvent): -1 | 1 | null => {
    if (matchShortcutValue(event, keybindings.columnReorderLeft)) return -1;

    if (matchShortcutValue(event, keybindings.columnReorderRight)) return 1;

    return null;
  }
});
