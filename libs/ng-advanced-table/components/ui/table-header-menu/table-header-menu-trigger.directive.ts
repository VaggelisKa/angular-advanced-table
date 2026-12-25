import type { ComponentRef } from '@angular/core';
import {
  DestroyRef,
  Directive,
  ElementRef,
  PendingTasks,
  ViewContainerRef,
  afterNextRender,
  inject,
  input,
  signal
} from '@angular/core';

import type { NatTableHeaderMenuFocus, NatTableHeaderMenuOptions } from '../../common/header-menu.type';
import type { NatTableHeaderMenu } from './table-header-menu';
import { NatTableHeaderMenuLoader } from './table-header-menu-loader.service';

const FOCUS_BY_KEY: Readonly<Partial<Record<string, NatTableHeaderMenuFocus>>> = {
  Enter: 'first',
  ' ': 'first',
  ArrowDown: 'first',
  ArrowUp: 'last'
};

let nextMenuId = 0;

/**
 * Turns a button into the column menu's trigger. It follows the ARIA menu
 * button pattern itself, because `ngMenuTrigger` would bring the code of the
 * menu into every table. The menu is downloaded separately.
 */
@Directive({
  selector: 'button[natTableHeaderMenuTrigger]',
  host: {
    'aria-haspopup': 'true',
    '[attr.aria-controls]': 'menu() ? menuId : null',
    '[attr.aria-expanded]': 'menu() !== null',
    '[attr.tabindex]': 'menu() ? -1 : 0',
    '(click)': 'toggle()',
    '(focusout)': 'onFocusOut($event)',
    '(keydown)': 'onKeydown($event)'
  }
})
export class NatTableHeaderMenuTrigger {
  public readonly natTableHeaderMenuTrigger = input.required<NatTableHeaderMenuOptions>();

  private readonly host = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly loader = inject(NatTableHeaderMenuLoader);
  private readonly pendingTasks = inject(PendingTasks);

  protected readonly menuId = `nat-table-header-menu-${nextMenuId++}`;
  protected readonly menu = signal<ComponentRef<NatTableHeaderMenu> | null>(null);
  /** Set while an opening waits for the download. */
  private request: { readonly focus: NatTableHeaderMenuFocus } | null = null;

  public constructor() {
    afterNextRender(() => this.loader.prefetch());
    inject(DestroyRef).onDestroy(() => {
      this.request = null;
    });
  }

  protected toggle(): void {
    if (this.menu()) this.close(false);
    else this.open('first');
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const focus = FOCUS_BY_KEY[event.key];

    if (focus) {
      event.preventDefault();
      event.stopPropagation();
      this.open(focus);
    } else if (event.key === 'Escape') {
      event.stopPropagation();

      if (this.menu() || this.request) event.preventDefault();

      this.close(true);
    }
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;

    // The menu is anchored next to the button, not inside this component's view.
    if (!next || !this.host.ownerDocument.getElementById(this.menuId)?.contains(next)) this.close(false);
  }

  private open(focus: NatTableHeaderMenuFocus): void {
    const menu = this.menu();

    if (menu) menu.instance.focusItem(focus);
    else if (this.loader.loaded) this.show(focus);
    else this.pendingTasks.run(async () => this.showWhenLoaded(focus));
  }

  /** Opens the menu after the download, unless the user has moved on by then. */
  private async showWhenLoaded(focus: NatTableHeaderMenuFocus): Promise<void> {
    const request = { focus };
    const root = this.host.getRootNode() as Document | ShadowRoot;
    const focused = root.activeElement;

    this.request = request;

    try {
      await this.loader.load();

      if (this.request === request && root.activeElement === focused) this.show(focus);
    } finally {
      if (this.request === request) this.request = null;
    }
  }

  private show(focus: NatTableHeaderMenuFocus): void {
    const { loaded } = this.loader;

    if (!loaded) return;

    const menu = this.viewContainer.createComponent(loaded);

    // `bindings` would do the same, but brings Angular's form control code along.
    menu.setInput('trigger', this.host);
    menu.setInput('options', this.natTableHeaderMenuTrigger);
    menu.setInput('menuId', this.menuId);
    menu.setInput('initialFocus', focus);
    menu.instance.dismissed.subscribe((refocus) => this.close(refocus));
    this.menu.set(menu);
  }

  private close(refocus: boolean): void {
    const menu = this.menu();

    this.request = null;

    if (!menu) return;

    // Before the menu goes away with the focus inside it.
    if (refocus) this.host.focus();

    this.menu.set(null);
    menu.destroy();
  }
}
