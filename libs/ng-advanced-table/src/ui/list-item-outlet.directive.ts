import { Directive, Injector, computed, inject, input, signal } from '@angular/core';

/** Exposes its element injector so that a `natListItemLabel` in the projected template can name the activator. */
@Directive({
  selector: '[natListItemOutlet]',
  exportAs: 'natListItemOutlet'
})
export class NatListItemOutlet {
  /** `null` while the item renders no activator. */
  public readonly labelId = input<string | null>(null, { alias: 'natListItemOutlet' });
  public readonly itemIndex = input.required<number>();

  public readonly injector = inject(Injector);

  // Registration order, so that the earliest label still rendered names the item.
  private readonly labels = signal<readonly object[]>([]);

  public readonly hasLabel = computed(() => this.labels().length > 0);

  public registerLabel(label: object): void {
    this.labels.update((labels) => [...labels, label]);
  }

  public unregisterLabel(label: object): void {
    this.labels.update((labels) => labels.filter((candidate) => candidate !== label));
  }

  public namesItem(label: object): boolean {
    return this.labels().at(0) === label;
  }
}
