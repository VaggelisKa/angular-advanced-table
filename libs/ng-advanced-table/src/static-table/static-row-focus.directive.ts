import type { OnChanges } from '@angular/core';
import { Directive, ElementRef, Injector, afterNextRender, inject, input } from '@angular/core';

/** Capture focus before the nested row repeater detaches and reinserts keyed views. */
@Directive({ selector: 'tbody[natStaticRowFocus]' })
export class NatStaticRowFocus implements OnChanges {
  public readonly natStaticRowFocus = input.required<readonly unknown[]>();

  private readonly body = inject<ElementRef<HTMLTableSectionElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  public ngOnChanges(): void {
    const document = this.body.ownerDocument;
    const active = document.activeElement;

    if (!active || !this.body.contains(active) || !(active instanceof HTMLElement)) return;

    afterNextRender(
      () => {
        // Leave removed controls and deliberate focus changes alone.
        if (document.activeElement === document.body && this.body.contains(active)) {
          active.focus();
        }
      },
      { injector: this.injector }
    );
  }
}
