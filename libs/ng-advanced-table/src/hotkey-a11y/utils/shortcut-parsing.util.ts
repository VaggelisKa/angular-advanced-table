import type { NatTableShortcut, NatTableShortcutValue } from '../common/keybindings.type';

const isMacPlatform = (): boolean =>
  typeof window !== 'undefined' &&
  typeof navigator !== 'undefined' &&
  /mac|ipad|iphone/i.test(`${navigator.userAgent} ${navigator.platform}`);

/** `key` is missing in the `keydown` that a browser sends when it autofills an input. */
const normalizeShortcutKeyForComparison = (key: string | undefined): string | undefined => {
  const lowerKey = key?.toLowerCase();

  return lowerKey === ' ' || lowerKey === 'spacebar' ? 'space' : lowerKey;
};

export const isSpaceShortcutKey = (key: string): boolean => normalizeShortcutKeyForComparison(key) === 'space';

const parseShortcutString = (shortcut: string): NatTableShortcut => {
  const parts = shortcut.split('+');
  let key = parts[parts.length - 1];

  if (shortcut.endsWith('++')) {
    key = '+';
    parts.pop();
  }

  const modifiers = new Set(parts.slice(0, -1).map((modifier) => modifier.trim().toLowerCase()));

  return {
    key: key.trim() || key,
    ctrlKey: modifiers.has('ctrl') || modifiers.has('control'),
    altKey: modifiers.has('alt'),
    shiftKey: modifiers.has('shift'),
    metaKey: modifiers.has('meta') || modifiers.has('cmd') || modifiers.has('win'),
    cmdOrCtrlKey: modifiers.has('mod') || modifiers.has('cmdorctrl') || modifiers.has('commandorcontrol')
  };
};

export const normalizeShortcut = (shortcut: string | NatTableShortcut): NatTableShortcut => {
  const { key, ctrlKey, altKey, shiftKey, metaKey, cmdOrCtrlKey } =
    typeof shortcut === 'string' ? parseShortcutString(shortcut) : shortcut;
  const isMac = isMacPlatform();

  return {
    key,
    ctrlKey: !!ctrlKey || (!!cmdOrCtrlKey && !isMac),
    altKey: !!altKey,
    shiftKey: !!shiftKey,
    metaKey: !!metaKey || (!!cmdOrCtrlKey && isMac)
  };
};

export const normalizeShortcutValue = (value: NatTableShortcutValue | undefined): NatTableShortcut[] =>
  value ? [value].flat().map((shortcut) => normalizeShortcut(shortcut)) : [];

export const matchShortcutValue = (pressed: KeyboardEvent | NatTableShortcut, value: NatTableShortcutValue | undefined): boolean =>
  normalizeShortcutValue(value).some(
    (shortcut) =>
      normalizeShortcutKeyForComparison(pressed.key) === normalizeShortcutKeyForComparison(shortcut.key) &&
      pressed.altKey === shortcut.altKey &&
      pressed.ctrlKey === shortcut.ctrlKey &&
      pressed.shiftKey === shortcut.shiftKey &&
      pressed.metaKey === shortcut.metaKey
  );

export const areShortcutValuesOverlapping = (
  valA: NatTableShortcutValue | undefined,
  valB: NatTableShortcutValue | undefined
): boolean => normalizeShortcutValue(valA).some((shortcut) => matchShortcutValue(shortcut, valB));
