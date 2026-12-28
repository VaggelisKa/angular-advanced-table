import type { NatTableShortcut, NatTableShortcutValue } from '../common/keybindings.type';

const isMacPlatform = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;

  const userAgent = (navigator.userAgent || '').toLowerCase();
  const platform = (navigator.platform || '').toLowerCase();

  return (
    userAgent.includes('mac') ||
    userAgent.includes('ipad') ||
    userAgent.includes('iphone') ||
    platform.includes('mac') ||
    platform.includes('ipad') ||
    platform.includes('iphone')
  );
};

/** `key` is missing in the `keydown` that a browser sends when it autofills an input. */
export const normalizeShortcutKeyForComparison = (key: string | undefined): string | undefined => {
  const lowerKey = key?.toLowerCase();

  return lowerKey === ' ' || lowerKey === 'spacebar' ? 'space' : lowerKey;
};

export const isSpaceShortcutKey = (key: string): boolean => normalizeShortcutKeyForComparison(key) === 'space';

const resolveModifierFlags = (
  modifiers: ReadonlySet<string>,
  isMac: boolean
): Pick<NatTableShortcut, 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'> => {
  const hasMod = modifiers.has('mod') || modifiers.has('cmdorctrl') || modifiers.has('commandorcontrol');

  return {
    ctrlKey: modifiers.has('ctrl') || modifiers.has('control') || (hasMod && !isMac),
    altKey: modifiers.has('alt'),
    shiftKey: modifiers.has('shift'),
    metaKey: modifiers.has('meta') || modifiers.has('cmd') || modifiers.has('win') || (hasMod && isMac)
  };
};

export const parseShortcutString = (shortcut: string): NatTableShortcut => {
  const parts = shortcut.split('+');
  let key = parts[parts.length - 1];

  if (key === '' && parts.length > 1 && shortcut.endsWith('++')) {
    key = '+';
    parts.pop();
  }

  const trimmedKey = key.trim();
  const resolvedKey = trimmedKey === '' && key.length > 0 ? key : trimmedKey;
  const modifiers = new Set(parts.slice(0, -1).map((m) => m.trim().toLowerCase()));

  return {
    key: resolvedKey,
    ...resolveModifierFlags(modifiers, isMacPlatform())
  };
};

export const normalizeShortcut = (shortcut: string | NatTableShortcut): NatTableShortcut => {
  if (typeof shortcut === 'string') {
    return parseShortcutString(shortcut);
  }
  const isMac = isMacPlatform();
  const hasMod = !!shortcut.cmdOrCtrlKey;

  return {
    key: shortcut.key,
    ctrlKey: !!shortcut.ctrlKey || (hasMod && !isMac),
    altKey: !!shortcut.altKey,
    shiftKey: !!shortcut.shiftKey,
    metaKey: !!shortcut.metaKey || (hasMod && isMac)
  };
};

export const areShortcutsEqual = (a: string | NatTableShortcut, b: string | NatTableShortcut): boolean => {
  const normA = normalizeShortcut(a);
  const normB = normalizeShortcut(b);

  return (
    normalizeShortcutKeyForComparison(normA.key) === normalizeShortcutKeyForComparison(normB.key) &&
    normA.altKey === normB.altKey &&
    normA.ctrlKey === normB.ctrlKey &&
    normA.shiftKey === normB.shiftKey &&
    normA.metaKey === normB.metaKey
  );
};

export const areShortcutValuesOverlapping = (
  valA: NatTableShortcutValue | undefined,
  valB: NatTableShortcutValue | undefined
): boolean => {
  if (!valA || !valB) return false;

  const listA = Array.isArray(valA) ? valA : [valA];
  const listB = Array.isArray(valB) ? valB : [valB];

  for (const a of listA) {
    for (const b of listB) {
      if (areShortcutsEqual(a, b)) return true;
    }
  }

  return false;
};
