import type { Injector } from '@angular/core';
import { effect, signal, untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import type { StaticTextSources } from './static-content-source';
import type { NatStaticContent } from './static-content.directive';

/** One effect per row follows the signals that all of its callbacks read. */
export class StaticContents {
  private readonly cells = new Set<NatStaticContent>();
  private readonly version = signal(0);
  private watching = false;

  public sources?: Pick<StaticTextSources, 'find'>;

  /** The injector places the effect in the row's view, ahead of its cells. */
  public constructor(public readonly injector: Injector) {}

  public add(cell: NatStaticContent): void {
    this.cells.add(cell);

    if (this.watching) {
      this.refresh();

      return;
    }

    this.watching = true;
    effect(
      () => {
        this.version();

        for (const content of this.cells) content.refresh();
      },
      { injector: this.injector }
    );
  }

  public delete(cell: NatStaticContent): void {
    this.cells.delete(cell);
  }

  public update(row: Row): void {
    if (!this.cells.size) return;

    for (const cell of this.cells) cell.setRow(row);

    this.refresh();
  }

  public refresh(): void {
    untracked(() => this.version.update((version) => version + 1));
  }
}
