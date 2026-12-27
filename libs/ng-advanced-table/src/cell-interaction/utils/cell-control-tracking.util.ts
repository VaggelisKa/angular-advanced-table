import { NAT_TABLE_HOST_SELECTOR } from '../cell-interaction.const';
import { getNatTableCellsWithin } from './cell-control-preparation.util';

/**
 * A removed node still owned by this table was moved, so its cells stay known. A cell detached,
 * mutated and reinserted within a single observer delivery is indistinguishable from a move, so
 * controls added in that window are not prepared.
 */
export const forgetDetachedNatTableCells = (removedNodes: NodeList, knownCells: WeakSet<HTMLElement>, host: HTMLElement): void => {
  for (const removedNode of removedNodes) {
    if (!(removedNode instanceof HTMLElement)) continue;

    if (removedNode.closest(NAT_TABLE_HOST_SELECTOR) === host) continue;

    for (const cell of getNatTableCellsWithin(removedNode)) {
      if (cell.closest(NAT_TABLE_HOST_SELECTOR) !== host) knownCells.delete(cell);
    }
  }
};
