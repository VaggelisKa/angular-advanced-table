import type { EffectRef, Injector } from '@angular/core';
import { DestroyRef, NgZone, afterNextRender, effect, signal, untracked } from '@angular/core';

import type { Row } from '../common/table-features.type';

type WatchedRow = {
  /** The row whose callbacks ran last. */
  readonly row: Row | undefined;
  /** Called once, after a signal that the row read has changed. */
  follow(): void;
};

/**
 * Most callbacks only format a value and never read a signal. Finds the rows
 * whose callbacks do, with one effect for the table instead of one per row.
 */
export class StaticTextWatch {
  /** Whether any callback turned out to read signals. New rows then expect it. */
  public found = false;

  private readonly rows = new Map<WatchedRow, () => boolean>();
  private readonly version = signal(0);
  private queued = false;
  // Rows still leave while an app shuts down, when nothing can be injected anymore.
  private readonly zone: NgZone;
  private readonly destroyRef: DestroyRef;
  private effect: EffectRef;
  /** Whether some rows wait for the table to replace or remove them. */
  private waiting = false;
  /** Whether that pass over the table is over. */
  private waited = false;

  public constructor(
    private readonly injector: Injector,
    private readonly currentRows: () => readonly unknown[]
  ) {
    this.zone = injector.get(NgZone);
    this.destroyRef = injector.get(DestroyRef);
    this.effect = this.start();
  }

  public add(row: WatchedRow, changed: () => boolean): void {
    this.rows.set(row, changed);
    this.restart();
  }

  public delete(row: WatchedRow): void {
    if (this.rows.delete(row)) this.restart();
  }

  private start(): EffectRef {
    return effect(
      () => {
        this.version();
        this.check();
      },
      { injector: this.injector }
    );
  }

  /** The effect holds on to every row that it read, so it also has to forget those that left. */
  private restart(): void {
    if (this.queued) return;

    this.queued = true;
    untracked(() => this.version.update((version) => version + 1));
    this.zone.runOutsideAngular(() => queueMicrotask(() => this.recover()));
  }

  /**
   * An error anywhere on the page can end change detection before the effect ran.
   * It then follows no new row, and no signal wakes it up. A new effect asks for another run.
   */
  private recover(): void {
    if (!this.queued || this.destroyRef.destroyed) return;

    this.effect.destroy();
    this.effect = this.start();
  }

  private check(): void {
    const { waited } = this;
    let current: ReadonlySet<unknown> | undefined;
    let followed = false;

    this.queued = false;
    this.waited = false;

    for (const [row, changed] of this.rows) {
      if (!changed()) continue;

      current ??= new Set(untracked(this.currentRows));

      // This pass over the table is about to replace or remove the row, unless an error ends it.
      if (!waited && !current.has(row.row)) {
        this.wait();
        continue;
      }

      this.found = true;
      this.rows.delete(row);
      followed = true;
      untracked(() => row.follow());
    }

    if (followed) this.restart();
  }

  private wait(): void {
    if (this.waiting) return;

    this.waiting = true;
    untracked(() =>
      afterNextRender(
        {
          write: () => {
            this.waiting = false;
            this.waited = true;
            this.restart();
          }
        },
        { injector: this.injector }
      )
    );
  }
}
