import { DestroyRef, ElementRef, Injectable, afterEveryRender, afterNextRender, inject } from '@angular/core';

import { ROW_ACTIVATE_INTERACTIVE_SELECTOR } from '../common/interaction.const';
import { NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER, NAT_TABLE_CELL_SELECTOR, NAT_TABLE_HOST_SELECTOR } from './cell-interaction.const';
import { getNatTableCellsWithin, prepareNatTableCellControl } from './utils/cell-control-preparation.util';
import { forgetDetachedNatTableCells } from './utils/cell-control-tracking.util';

type NatTableCellControlSnapshot = {
  readonly cells: readonly HTMLElement[];
  readonly controls: readonly HTMLElement[];
};

const isWithin = (node: Element, roots: ReadonlySet<Element>): boolean => {
  for (let element: Element | null = node; element; element = element.parentElement) {
    if (roots.has(element)) return true;
  }

  return false;
};

/**
 * Existing cells are tracked, so that Angular's DOM moves during sorting and reordering do not
 * trigger subtree rescans.
 */
// eslint-disable-next-line @angular-eslint/use-injectable-provided-in -- per-table manager, provided by NatGrid rather than shared across tables.
@Injectable()
export class NatTableCellControlManager {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly knownCells = new WeakSet<HTMLElement>();
  private started = false;
  private observer: MutationObserver | null = null;

  public startCellControlPreparation(): void {
    if (this.started) return;

    this.started = true;

    const mutationObserverCtor = globalThis.MutationObserver;

    if (typeof mutationObserverCtor === 'undefined') {
      // One table-level snapshot per render rather than one scan per cell.
      afterEveryRender({
        earlyRead: () => this.readSnapshot(),
        write: (snapshot) => this.prepareSnapshot(snapshot)
      });

      return;
    }

    afterNextRender({
      earlyRead: () => {
        const snapshot = this.readSnapshot();

        // Observe before any write callback can add controls, independent of Angular's callback ordering.
        this.observe(mutationObserverCtor);

        return snapshot;
      },
      write: (snapshot) => {
        this.prepareSnapshot(snapshot);

        const pendingMutations = this.observer?.takeRecords() ?? [];

        if (pendingMutations.length > 0) this.prepareMutations(pendingMutations);
      }
    });

    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  private readSnapshot(): NatTableCellControlSnapshot {
    const cells = Array.from(this.host.querySelectorAll<HTMLElement>(NAT_TABLE_CELL_SELECTOR)).filter((cell) =>
      this.isOwnedCell(cell)
    );
    const controls = Array.from(this.host.querySelectorAll<HTMLElement>(ROW_ACTIVATE_INTERACTIVE_SELECTOR)).filter((control) =>
      this.isOwnedControl(control)
    );

    return { cells, controls };
  }

  private prepareSnapshot(snapshot: NatTableCellControlSnapshot): void {
    for (const cell of snapshot.cells) {
      this.knownCells.add(cell);
    }

    for (const control of snapshot.controls) {
      prepareNatTableCellControl(control);
    }
  }

  private observe(mutationObserverCtor: typeof MutationObserver): void {
    this.observer = new mutationObserverCtor((mutations) => this.prepareMutations(mutations));
    this.observer.observe(this.host, {
      attributes: true,
      attributeFilter: [...NAT_TABLE_CELL_CONTROL_ATTRIBUTE_FILTER],
      childList: true,
      subtree: true
    });
  }

  private prepareMutations(mutations: readonly MutationRecord[]): void {
    const readyRoots = new Set<Element>();

    for (const { type, target, removedNodes, addedNodes } of mutations) {
      if (type === 'attributes') {
        if (target instanceof HTMLElement) this.prepareControl(target);

        continue;
      }

      forgetDetachedNatTableCells(removedNodes, this.knownCells, this.host);

      for (const node of addedNodes) {
        if (node instanceof HTMLElement && !this.knownCells.has(node) && !isWithin(node, readyRoots)) {
          this.prepareAddedSubtree(node, readyRoots);
        }
      }
    }
  }

  private prepareAddedSubtree(root: HTMLElement, readyRoots: Set<Element>): void {
    const newCells = getNatTableCellsWithin(root).filter((cell) => !this.knownCells.has(cell) && this.isOwnedCell(cell));

    if (!newCells.length) {
      const owner = root.closest<HTMLElement>(NAT_TABLE_CELL_SELECTOR);

      if (!owner || !this.knownCells.has(owner) || !this.isOwnedCell(owner)) return;
    }

    for (const element of [root, ...root.querySelectorAll<HTMLElement>(ROW_ACTIVATE_INTERACTIVE_SELECTOR)]) {
      this.prepareControl(element);
    }

    for (const cell of newCells) {
      this.knownCells.add(cell);
    }

    readyRoots.add(root);
  }

  private prepareControl(element: HTMLElement): void {
    if (element.matches(ROW_ACTIVATE_INTERACTIVE_SELECTOR) && this.isOwnedControl(element)) prepareNatTableCellControl(element);
  }

  private isOwnedCell(cell: HTMLElement): boolean {
    return cell.closest(NAT_TABLE_HOST_SELECTOR) === this.host;
  }

  private isOwnedControl(control: HTMLElement): boolean {
    const cell = control.closest<HTMLElement>(NAT_TABLE_CELL_SELECTOR);

    return cell !== null && this.isOwnedCell(cell);
  }
}
