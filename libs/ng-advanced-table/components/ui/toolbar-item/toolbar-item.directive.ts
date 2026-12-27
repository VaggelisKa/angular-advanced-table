import { ToolbarWidget } from '@angular/aria/toolbar';
import { DestroyRef, Directive, afterNextRender, effect, inject, input, isDevMode } from '@angular/core';

import { NAT_TOOLBAR_ITEM } from '../../common/toolbar.const';
import type { NatToolbarItemPosition, NatToolbarItemRef } from '../../common/toolbar.type';
import {
  hasUnreachableShadowRoot,
  isNatToolbarIntrinsicControl,
  resolveNatToolbarFocusTarget,
  resolveNatToolbarImplicitFocusTarget,
  restoreNatToolbarFocusTargetTabStop,
  suppressNatToolbarFocusTargetTabStop
} from '../../utils/toolbar-focus-target.util';

/**
 * Marks an interactive element as a toolbar item, so that it joins the roving keyboard focus
 * (Left/Right, Home/End) of the surrounding `<nat-table-toolbar>`.
 *
 * `natToolbarItemPosition="start" | "center" | "end"` (default `start`) picks the toolbar slot. It
 * MUST be a static attribute: a binding always lands in the start slot.
 *
 * On a wrapper (an Angular component host, a custom element, any design-system button) focus is
 * forwarded to the first focusable descendant. `natToolbarItemFocusTarget` overrides that choice
 * with a CSS selector.
 *
 * @example
 * ```html
 * <nat-table-toolbar>
 *   <button natToolbarItem natToolbarItemPosition="start">Export</button>
 *   <input natToolbarItem type="search" aria-label="Filter" />
 *   <my-split-button natToolbarItem natToolbarItemFocusTarget=".primary">Filters</my-split-button>
 * </nat-table-toolbar>
 * ```
 */
@Directive({
  selector: '[natToolbarItem]',
  providers: [{ provide: NAT_TOOLBAR_ITEM, useExisting: NatToolbarItem }],
  hostDirectives: [{ directive: ToolbarWidget, inputs: ['disabled', 'id'] }],
  host: {
    '(focus)': 'redirectFocusToTarget($event)'
  }
})
export class NatToolbarItem implements NatToolbarItemRef {
  public readonly natToolbarItemPosition = input<NatToolbarItemPosition>('start');

  /**
   * CSS selector for the descendant that should receive focus instead of this host. Set it when the
   * default, the first focusable descendant, picks the wrong control. An open shadow root is
   * searched before light DOM.
   *
   * The resolved element gets `tabindex="-1"`, so that the toolbar keeps exactly one Tab stop.
   * Registration and hit-testing stay on the host: Aria resolves events with
   * `item.element().contains(target)`, and shadow-DOM events retarget to the host.
   */
  public readonly natToolbarItemFocusTarget = input<string | undefined>(undefined);

  private readonly widget = inject(ToolbarWidget, { self: true });
  private readonly destroyRef = inject(DestroyRef);

  private observer: MutationObserver | null = null;

  /** A shadow root may appear after the first pass. */
  private observedRoot: Node | null = null;

  /** One warning per item, so that a mistyped selector does not spam every focus. */
  private hasWarnedUnresolved = false;

  private hasWarnedSealed = false;

  /** Guards against queueing a `whenDefined` continuation on every observer tick. */
  private isAwaitingUpgrade = false;

  private suppressedTarget: HTMLElement | null = null;

  /** `null` when it carried none. */
  private suppressedTargetPriorTabIndex: string | null = null;

  private isDestroyed = false;

  public constructor() {
    afterNextRender(() => this.syncFocusTarget());

    // A changed selector invalidates whatever was suppressed before.
    effect(() => {
      this.natToolbarItemFocusTarget();
      this.hasWarnedUnresolved = false;
      this.syncFocusTarget();
    });

    this.destroyRef.onDestroy(() => {
      this.isDestroyed = true;
      this.observer?.disconnect();
      this.restoreSuppressedTarget();
    });
  }

  public get id(): string {
    return this.widget.id();
  }

  /**
   * The widget's identity for Aria registration and hit-testing, never the nominated focus target.
   * See `natToolbarItemFocusTarget`.
   */
  public get element(): HTMLElement {
    return this.widget.element;
  }

  public readonly position = this.natToolbarItemPosition;

  public focus(): void {
    (this.resolveFocusTarget() ?? this.element).focus();
  }

  /**
   * `focus` does not bubble, so this fires only when the host itself is focused, which covers every
   * path Aria uses.
   */
  protected redirectFocusToTarget(event: FocusEvent): void {
    if (event.target !== this.element) return;

    const target = this.resolveFocusTarget();

    if (!target || target === this.element) return;

    // Shift+Tab out of the control lands on the host, which precedes it in sequential order.
    // Redirecting there would throw focus straight back in and trap the user.
    if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;

    this.suppressTargetTabStop(target);
    target.focus();
  }

  /** A plain `<button>` or `<input>` item is the control itself. */
  private get forwardsFocus(): boolean {
    return this.natToolbarItemFocusTarget() !== undefined || !isNatToolbarIntrinsicControl(this.element);
  }

  /**
   * Warns once in dev mode when a selector cannot be satisfied, or a sealed wrapper hides its
   * control entirely.
   */
  private resolveFocusTarget(): HTMLElement | null {
    const selector = this.natToolbarItemFocusTarget();
    const host = this.element;

    if (selector === undefined) {
      const implicitTarget = resolveNatToolbarImplicitFocusTarget(host);

      if (!implicitTarget && isDevMode() && !this.hasWarnedSealed && hasUnreachableShadowRoot(host)) {
        this.hasWarnedSealed = true;

        console.warn(
          `[ng-advanced-table/components] natToolbarItem on <${host.tagName.toLowerCase()}>: the element renders into a closed ` +
            'shadow root, so no inner control can receive roving focus. Author it with an open shadow root (Stencil: ' +
            '`shadow: true`, or `delegatesFocus: true`), or opt the toolbar out with focusManagement="none".'
        );
      }

      return implicitTarget;
    }

    const target = resolveNatToolbarFocusTarget(host, selector);

    if (!target && isDevMode() && !this.hasWarnedUnresolved) {
      this.hasWarnedUnresolved = true;

      const reason = hasUnreachableShadowRoot(host)
        ? `<${host.tagName.toLowerCase()}> renders into a closed shadow root, which cannot be reached. ` +
          'Author the element with an open shadow root (Stencil: `shadow: true`, or `delegatesFocus: true`).'
        : `no descendant of <${host.tagName.toLowerCase()}> matches it.`;

      console.warn(`[ng-advanced-table/components] natToolbarItemFocusTarget="${selector}": ${reason}`);
    }

    return target;
  }

  /** Cannot wait for first focus: an un-suppressed inner control is a second Tab stop from the start. */
  private syncFocusTarget(): void {
    if (this.isDestroyed) return;

    if (!this.forwardsFocus) {
      // Intrinsic control with no selector: the host is the target, so the
      // re-render watch has nothing to guard and nothing stays suppressed.
      this.observer?.disconnect();
      this.observedRoot = null;
      this.restoreSuppressedTarget();

      return;
    }

    this.observeFocusTarget();
    this.awaitCustomElementUpgrade();

    const target = this.resolveFocusTarget();

    if (target && target !== this.element) {
      this.suppressTargetTabStop(target);
    } else {
      // Selector no longer resolves (changed, or the wrapper re-rendered the
      // control away) — whatever was suppressed before is no longer ours.
      this.restoreSuppressedTarget();
    }
  }

  /**
   * Restores any previously suppressed control first. Re-suppressing the same element keeps its
   * original tabindex record.
   */
  private suppressTargetTabStop(target: HTMLElement): void {
    if (this.suppressedTarget !== target) {
      this.restoreSuppressedTarget();
      this.suppressedTarget = target;
      this.suppressedTargetPriorTabIndex = target.getAttribute('tabindex');
    }

    suppressNatToolbarFocusTargetTabStop(target);
  }

  private restoreSuppressedTarget(): void {
    const target = this.suppressedTarget;

    if (!target) return;

    this.suppressedTarget = null;
    restoreNatToolbarFocusTargetTabStop(target, this.suppressedTargetPriorTabIndex);
    this.suppressedTargetPriorTabIndex = null;
  }

  /**
   * A component that rebuilds its control drops the `tabindex="-1"` we set, which would silently
   * restore the second Tab stop. Only `childList` is observed, so writing the attribute back cannot
   * feed the observer its own mutation.
   */
  private observeFocusTarget(): void {
    const mutationObserverCtor = globalThis.MutationObserver;

    if (typeof mutationObserverCtor === 'undefined') return;

    const host = this.element;
    const root = host.shadowRoot ?? host;

    if (this.observedRoot === root) return;

    this.observer?.disconnect();
    this.observer = new mutationObserverCtor(() => this.syncFocusTarget());
    this.observer.observe(root, { childList: true, subtree: true });
    this.observedRoot = root;
  }

  /** A custom element that is not yet upgraded has neither a shadow root nor rendered children. */
  private awaitCustomElementUpgrade(): void {
    const host = this.element;
    const tagName = host.tagName.toLowerCase();
    const registry = globalThis.customElements;

    // The DOM lib types the registry as always present, but it is absent on the server.
    if (typeof registry === 'undefined') return;

    if (this.isAwaitingUpgrade || !tagName.includes('-') || registry.get(tagName)) return;

    this.isAwaitingUpgrade = true;

    void registry.whenDefined(tagName).then(() => {
      this.isAwaitingUpgrade = false;
      this.syncFocusTarget();
    });
  }
}
