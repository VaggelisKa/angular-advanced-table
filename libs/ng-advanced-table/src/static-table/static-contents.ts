import type { EffectRef, Injector } from '@angular/core';
import { effect, untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import { NatTableState } from '../domain-logic/table.state';
import type { StaticTextSources } from './static-content-source';
import type { NatStaticContent } from './static-content.directive';

/** One effect per row follows the signals that all of its callbacks read. */
export class StaticContents {
  private readonly cells = new Set<NatStaticContent>();
  private watcher?: EffectRef;
  private readonly data;
  private seen?: readonly unknown[];
  private pending = false;

  public sources?: StaticTextSources;

  /** The injector places the effect in the row's view, ahead of its cells. */
  public constructor(public readonly injector: Injector) {
    this.data = injector.get(NatTableState).data;
  }

  public add(cell: NatStaticContent): void {
    this.cells.add(cell);
    this.refresh();
  }

  public refresh(): void {
    if (this.pending) return;

    this.pending = true;

    this.watcher?.destroy();
    this.watcher = effect(
      () => {
        // Columns added after mount can bind their rows after this effect runs.
        const seen = this.seen;

        this.seen = this.cells.size ? this.data() : undefined;

        if (!this.pending && this.seen !== seen) return;

        this.pending = false;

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

    // New data already scheduled this row. A new row model over the same data still needs a pass.
    if (this.seen === untracked(this.data)) untracked(() => this.refresh());
    else this.pending = true;
  }
}
