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
  private state?: NatTableState;
  private seen?: readonly unknown[];
  private pending = false;

  public sources?: StaticTextSources;

  /** The injector places the effect in the row's view, ahead of its cells. */
  public constructor(public readonly injector: Injector) {}

  public add(cell: NatStaticContent): void {
    this.cells.add(cell);
    this.refresh();
  }

  public refresh(): void {
    if (this.pending) return;

    this.pending = true;
    this.state ??= this.injector.get(NatTableState);
    const { state } = this;

    this.watcher?.destroy();
    this.watcher = effect(
      () => {
        this.pending = false;
        this.seen = this.cells.size ? state.data() : undefined;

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
    if (this.state && this.seen === untracked(this.state.data)) untracked(() => this.refresh());
  }
}
