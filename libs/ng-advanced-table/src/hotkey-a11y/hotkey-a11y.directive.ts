import {
  DestroyRef,
  Directive,
  ElementRef,
  afterEveryRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input
} from '@angular/core';

import { NAT_EN_LOCALE_ID, NAT_TABLE_INTL, mergeNatTableAccessibilityText, resolveNatTableIntl } from 'ng-advanced-table/locale';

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
  private readonly natTableService = inject(NatTableService, { optional: true });
  private readonly globalKeybindings = inject(NAT_TABLE_KEYBINDINGS, { optional: true }) ?? {};
  private readonly tableIntlConfig = inject(NAT_TABLE_INTL);

  public readonly natHotkeyA11y = input<keyof NatTableKeybindings | ''>('');
  public readonly natTableHotkeyA11y = input<keyof NatTableKeybindings | ''>('');
  public readonly appHotkeyA11y = input<keyof NatTableKeybindings | ''>('');

  private readonly shortcut = computed(() => {
    const action = this.natHotkeyA11y() || this.natTableHotkeyA11y() || this.appHotkeyA11y();

    if (!action) return '';

    const keybindings = this.natTableService?.keybindings() ?? mergeNatTableKeybindings(this.globalKeybindings);

    return serializeShortcutValue(keybindings[action]);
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
  private lastWrittenAriaLabel = '';
  private originalAriaLabel = '';

  public constructor() {
    const nativeEl = this.el.nativeElement;
    const update = (): void => this.writeAriaLabel();

    effect(() => this.writeAttribute('aria-keyshortcuts', this.shortcut()));

    // After render, so that bound labels are in the DOM. This skips the server, where a written
    // label would become the consumer's label on hydration.
    afterRenderEffect(update);

    if (typeof globalThis.MutationObserver === 'undefined') {
      afterEveryRender(update);

      return;
    }

    const observer = new MutationObserver(update);

    observer.observe(nativeEl, {
      attributes: true,
      attributeFilter: ['aria-label'],
      childList: true,
      characterData: true,
      subtree: true
    });
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private writeAriaLabel(): void {
    const nativeEl = this.el.nativeElement;
    const shortcutText = this.shortcut();
    const formatShortcutLabel = this.formatShortcutLabel();
    const currentAriaLabel = nativeEl.getAttribute('aria-label') ?? '';

    if (currentAriaLabel !== this.lastWrittenAriaLabel) this.originalAriaLabel = currentAriaLabel;

    const label = this.originalAriaLabel || readTrimmedText(nativeEl);
    const ariaLabel = shortcutText && label ? (formatShortcutLabel?.({ label, shortcutText }) ?? label) : this.originalAriaLabel;

    this.lastWrittenAriaLabel = ariaLabel;

    // Every write runs the observer again, so an unchanged label must not be written.
    if (ariaLabel !== currentAriaLabel) this.writeAttribute('aria-label', ariaLabel);
  }

  private writeAttribute(name: string, value: string): void {
    if (value) {
      this.el.nativeElement.setAttribute(name, value);
    } else {
      this.el.nativeElement.removeAttribute(name);
    }
  }
}
