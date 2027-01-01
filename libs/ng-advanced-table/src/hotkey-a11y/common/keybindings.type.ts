export type NatTableShortcut = {
  /** As in `KeyboardEvent.key`, e.g. `'ArrowLeft'`, `'Enter'`, `'a'`. */
  readonly key: string;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
  readonly shiftKey?: boolean;
  readonly metaKey?: boolean;
  /** Maps to Command (metaKey) on Mac/iOS, and Control (ctrlKey) on other platforms. */
  readonly cmdOrCtrlKey?: boolean;
};

/** A string is a shorthand such as `'Mod+Shift+ArrowLeft'`, where `Mod` stands for `cmdOrCtrlKey`. */
export type NatTableShortcutValue = string | NatTableShortcut | (string | NatTableShortcut)[];

export type NatTableKeybindings = {
  /** Keys that activate a row. Default: `['Enter', ' ', 'Spacebar']` */
  readonly rowActivate?: NatTableShortcutValue;
  /** Key combination to reorder a column to the left. Default: `'Mod+Shift+ArrowLeft'` */
  readonly columnReorderLeft?: NatTableShortcutValue;
  /** Key combination to reorder a column to the right. Default: `'Mod+Shift+ArrowRight'` */
  readonly columnReorderRight?: NatTableShortcutValue;
  /** Key combination to step into a cell's first interactive control. Default: `'Enter'` */
  readonly cellEnterControl?: NatTableShortcutValue;
  /** Key combination to return focus from a control back to the parent cell. Default: `'Escape'` */
  readonly cellExitControl?: NatTableShortcutValue;
  /** Key combination to move to the next interactive control inside a cell. Default: `'Tab'` */
  readonly cellTabNextControl?: NatTableShortcutValue;
  /** Key combination to move to the previous interactive control inside a cell. Default: `'Shift+Tab'` */
  readonly cellTabPrevControl?: NatTableShortcutValue;
};

export type NatTableKeyboard = {
  readonly cellInteraction: {
    readonly enter: (event: KeyboardEvent) => boolean;
    readonly exit: (event: KeyboardEvent) => boolean;
    readonly next: (event: KeyboardEvent) => boolean;
    readonly previous: (event: KeyboardEvent) => boolean;
  };
  readonly rowActivate: (event: KeyboardEvent) => boolean;
  /** A side of the screen in both text directions: `-1` is left, `1` is right. */
  readonly columnReorderDirection: (event: KeyboardEvent) => -1 | 1 | null;
};
