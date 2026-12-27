import {
  DestroyRef,
  Directive,
  ElementRef,
  Renderer2,
  afterEveryRender,
  computed,
  effect,
  inject,
  input,
  signal
} from '@angular/core';

import { NAT_EN_LOCALE_ID, NAT_TABLE_INTL, mergeNatTableAccessibilityText, resolveNatTableIntl } from 'ng-advanced-table/locale';
import type { NatTableAccessibilityText } from 'ng-advanced-table/locale';

import { NatTableService } from '../domain-logic/table.service';
import { NAT_TABLE_KEYBINDINGS } from './common/keybindings.const';
import type { NatTableKeybindings } from './common/keybindings.type';
import { mergeNatTableKeybindings, serializeShortcutValue } from './utils/keybindings.util';

const readTrimmedText = (nativeEl: HTMLElement): string => (nativeEl.textContent || nativeEl.innerText || '').trim();

/**
 * Updates `aria-keyshortcuts` and appends shortcut descriptions to `aria-label`, keeping the
 * element's base text.
 */
@Directive({
  selector: '[natHotkeyA11y], [natTableHotkeyA11y], [appHotkeyA11y]'
})
export class NatTableHotkeyA11y {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);
  private readonly natTableService = inject(NatTableService, { optional: true });
  private readonly globalKeybindings = inject(NAT_TABLE_KEYBINDINGS, { optional: true }) ?? {};
  private readonly tableIntlConfig = inject(NAT_TABLE_INTL);

  public readonly natHotkeyA11y = input<keyof NatTableKeybindings | ''>('');
  public readonly natTableHotkeyA11y = input<keyof NatTableKeybindings | ''>('');
  public readonly appHotkeyA11y = input<keyof NatTableKeybindings | ''>('');

  private readonly actionKey = computed<keyof NatTableKeybindings | null>(() => {
    const val = this.natHotkeyA11y() || this.natTableHotkeyA11y() || this.appHotkeyA11y();

    return val ? (val as keyof NatTableKeybindings) : null;
  });

  private readonly keybindings = computed(() => {
    if (this.natTableService) {
      return this.natTableService.keybindings();
    }

    return mergeNatTableKeybindings({}, this.globalKeybindings);
  });

  private readonly shortcut = computed(() => {
    const key = this.actionKey();

    if (!key) return '';

    const bindings = this.keybindings();
    const value = bindings[key];

    return serializeShortcutValue(value);
  });

  // Same order as the table's accessibility copy: the active locale dictionary, then the table's
  // own `accessibilityText`. Outside a table there is no locale, so English applies.
  private readonly formatShortcutLabel = computed(() => {
    const localeId = this.natTableService?.locale() ?? NAT_EN_LOCALE_ID;

    return mergeNatTableAccessibilityText(
      resolveNatTableIntl(this.tableIntlConfig, localeId).accessibilityText,
      this.natTableService?.accessibilityText()
    ).shortcutLabel;
  });

  // Tells the directive's own writes from a consumer's edit, whatever the label shape of the
  // locale.
  private lastWrittenAriaLabel: string | null = null;

  private readonly originalAriaLabel = signal<string | null>(null);
  private readonly originalInnerText = signal<string>('');

  private readonly baseLabel = computed(() => {
    return this.originalAriaLabel() ?? this.originalInnerText();
  });

  // Guards against the directive's own attribute writes re-triggering the observer.
  private updatingAttributes = false;

  public constructor() {
    const nativeEl = this.el.nativeElement;

    this.originalAriaLabel.set(nativeEl.getAttribute('aria-label'));
    this.originalInnerText.set(readTrimmedText(nativeEl));

    const observer = this.createMutationObserver(nativeEl);

    if (!observer) {
      afterEveryRender(() => {
        this.syncExternalAriaLabel(nativeEl);
        this.originalInnerText.set(readTrimmedText(nativeEl));
      });
    }

    this.destroyRef.onDestroy(() => observer?.disconnect());

    effect(() => {
      const currentShortcut = this.shortcut();
      const base = this.baseLabel();
      const formatShortcutLabel = this.formatShortcutLabel();

      this.updatingAttributes = true;

      try {
        this.writeAriaAttributes(nativeEl, currentShortcut, base, formatShortcutLabel);
      } finally {
        this.updatingAttributes = false;
      }
    });
  }

  private createMutationObserver(nativeEl: HTMLElement): MutationObserver | null {
    const mutationObserverCtor = globalThis.MutationObserver;

    if (typeof mutationObserverCtor === 'undefined') return null;

    const observer = new mutationObserverCtor((mutations) => this.syncFromMutations(nativeEl, mutations));

    observer.observe(nativeEl, {
      attributes: true,
      attributeFilter: ['aria-label'],
      childList: true,
      characterData: true,
      subtree: true
    });

    return observer;
  }

  private syncFromMutations(nativeEl: HTMLElement, mutations: MutationRecord[]): void {
    if (this.updatingAttributes) return;

    const isAriaLabel = (mutation: MutationRecord): boolean =>
      mutation.type === 'attributes' && mutation.attributeName === 'aria-label';
    const isTextMutation = (mutation: MutationRecord): boolean => mutation.type === 'childList' || mutation.type === 'characterData';

    if (mutations.some(isAriaLabel)) {
      this.syncExternalAriaLabel(nativeEl);
    }

    if (mutations.some(isTextMutation)) {
      this.originalInnerText.set(readTrimmedText(nativeEl));
    }
  }

  private syncExternalAriaLabel(nativeEl: HTMLElement): void {
    const newAriaLabel = nativeEl.getAttribute('aria-label');

    if (!newAriaLabel) {
      this.originalAriaLabel.set(null);

      return;
    }

    if (!this.shortcut() || newAriaLabel !== this.lastWrittenAriaLabel) {
      this.originalAriaLabel.set(newAriaLabel);
    }
  }

  private writeAriaAttributes(
    nativeEl: HTMLElement,
    currentShortcut: string,
    base: string,
    formatShortcutLabel: NatTableAccessibilityText['shortcutLabel']
  ): void {
    if (!currentShortcut) {
      this.renderer.removeAttribute(nativeEl, 'aria-keyshortcuts');
      this.writeAriaLabel(nativeEl, this.originalAriaLabel());

      return;
    }

    this.renderer.setAttribute(nativeEl, 'aria-keyshortcuts', currentShortcut);
    this.writeAriaLabel(nativeEl, base ? (formatShortcutLabel?.({ label: base, shortcutText: currentShortcut }) ?? base) : null);
  }

  private writeAriaLabel(nativeEl: HTMLElement, label: string | null): void {
    if (label) {
      this.lastWrittenAriaLabel = label;
      this.renderer.setAttribute(nativeEl, 'aria-label', label);
    } else {
      this.lastWrittenAriaLabel = null;
      this.renderer.removeAttribute(nativeEl, 'aria-label');
    }
  }
}
