import { isPlatformServer } from '@angular/common';
import { DestroyRef, NgZone, PLATFORM_ID, ViewContainerRef, inject } from '@angular/core';

import type { Item } from './static-row-order';

type Id = Item['id'];

/** The row whose element another one takes over. `@for` tracks both by the same id. */
export type TakenRows = Map<Id, Id>;

/** Sub-headers have none. */
type Selectable = { readonly getIsSelected?: () => boolean };
/** A table draws rows, and a grid items that hold one. */
type NewItem = Item & Selectable & { readonly row?: Selectable };

/**
 * Rows that come in take over the elements of rows that left, which is faster than new ones.
 * Whatever else such an element holds would pass to the next record too, so rows with content,
 * marks or focus of the app get new ones.
 */
export class RowTakeover {
  private readonly zone = inject(NgZone);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));
  private readonly anchor = inject(ViewContainerRef).element.nativeElement as Node;
  private body?: HTMLTableSectionElement;
  private observer?: MutationObserver;
  /** Rows that anything but the table changed. */
  private readonly changed = new WeakSet<Node>();
  /** An animation of the app plays once per element, so a page change needs new ones. */
  private isAnimated = false;

  public constructor() {
    // The body stays when a table without records replaces the rows.
    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      this.body?.removeEventListener('animationstart', this.onAnimation);
    });
  }

  /** Call it once the table has drawn its rows. */
  public watch(): void {
    this.observer?.observe(this.body as Node, { attributes: true, characterData: true, childList: true, subtree: true });
  }

  /**
   * Call it before the table draws its rows. Rows only take over an element that came after the same
   * row that stays, because one from elsewhere would have to move.
   */
  public start(shown: readonly Item[], items: readonly NewItem[], takenRows: TakenRows, interrupted: boolean): void {
    if (this.isServer) return;

    this.body ??= this.anchor.parentNode as HTMLTableSectionElement;

    const { body } = this;

    // The app may have marked or animated the rows of a server, or any row since an error.
    if (interrupted || !this.observer) for (const row of body.rows) this.changed.add(row);

    // Angular would check the app after each change of a row.
    this.observer ??= this.zone.runOutsideAngular(() => {
      body.addEventListener('animationstart', this.onAnimation);

      return new MutationObserver(this.note);
    });
    this.note(this.observer.takeRecords());
    this.observer.disconnect();
    takenRows.clear();

    if (this.isAnimated) return;

    const places = new Map(shown.map(({ id }, place) => [id, place]));
    const ids = new Set(items.map(({ id }) => id));
    let place = 0;

    for (const item of items) {
      const before = places.get(item.id);
      const left = shown.at(place)?.id;

      if (before !== undefined) place = before + 1;
      else if (left !== undefined && !ids.has(left)) {
        // The color of a selected row fades in and out.
        if ((item.row ?? item).getIsSelected?.() === false && this.isFree(body.rows[place], left)) takenRows.set(item.id, left);

        place++;
      }
    }
  }

  private readonly onAnimation = ({ target }: Event): void => {
    if (target !== this.body) this.isAnimated = true;
  };

  private readonly note = (changes: readonly MutationRecord[]): void => {
    for (const { target } of changes) {
      const element = 'closest' in target ? (target as Element) : target.parentElement;

      this.changed.add(element?.closest('tr') ?? target);
    }
  };

  private isFree(row: HTMLTableRowElement | undefined, id: Id): boolean {
    return (
      row?.dataset['rowId'] === id &&
      // Marked text would stay marked, but show another record. `isCollapsed` misses it in a shadow root.
      row.ownerDocument.getSelection()?.type !== 'Range' &&
      !this.changed.has(row) &&
      !row.matches('[aria-selected=true], [data-selected=true]') &&
      // Some versions of jsdom throw for `:focus-within`.
      !row.contains((row.getRootNode() as Document | ShadowRoot).activeElement) &&
      !row.querySelector('[data-active], .rendered-cell:not(.is-plain)') &&
      // A script can highlight a row this way. jsdom has no animations.
      !(row as Partial<Element>).getAnimations?.({ subtree: true }).length &&
      // Libraries keep their notes on an element, and zone.js its listeners. The table has a listener
      // of its own on each row.
      [row, ...row.querySelectorAll('*')].every((element) =>
        Object.keys(element).every(
          (key) =>
            /^__(ng|jsaction)/.test(key) ||
            (element === row &&
              ['__zone_symbol__clickfalse', row.role && '__zone_symbol__keydownfalse'].includes(key) &&
              (element as unknown as Record<string, unknown[] | null>)[key]?.length === 1)
        )
      )
    );
  }
}
