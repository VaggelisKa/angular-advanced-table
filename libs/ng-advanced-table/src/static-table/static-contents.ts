import type { Injector } from '@angular/core';
import { effect, signal, untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';
import type { StaticTextSources } from './static-content-source';
import type { NatStaticContent } from './static-content.directive';

/**
 * The custom cells of one row. A single effect follows the signals that their
 * callbacks read, and each cell only renders when its own content changed.
 */
export class StaticContents {
  private readonly cells = new Set<NatStaticContent>();
  private readonly version = signal(0);
  private watching = false;

  /** What the row already read to find out whether it shows only text. */
  public sources?: StaticTextSources;

  /** The injector places the effect in the row's view, ahead of its cells. */
  public constructor(private readonly injector: Injector) {}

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
        this.refreshCells();
      },
      { injector: this.injector }
    );
  }

  public delete(cell: NatStaticContent): void {
    this.cells.delete(cell);
  }

  /** Hand over a new row without a template pass. */
  public update(row: Row): void {
    if (!this.cells.size) return;

    for (const cell of this.cells) cell.setRow(row);

    this.refresh();
  }

  /** Have the row's effect visit the cells again, so that it follows the signals of new callbacks. */
  public refresh(): void {
    untracked(() => this.version.update((version) => version + 1));
  }

  /** A callback that throws must not stop the row's other cells from following their signals. */
  private refreshCells(): void {
    const errors: unknown[] = [];

    for (const cell of this.cells) {
      try {
        cell.refresh();
      } catch (error) {
        errors.push(error);
      }
    }

    if (errors.length) throw errors[0];
  }
}
