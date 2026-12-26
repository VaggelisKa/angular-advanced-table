import { InjectionToken } from '@angular/core';

/** Brings a header into view after its column moved. */
export type NatTableHeaderScroller = {
  scrollHeaderIntoView(columnId: string): void;
};

/**
 * Resolves the header scroller of the enclosing table. Provided by `NatGrid`.
 *
 * A token rather than `NatTableReorderService`, so that a companion that asks
 * for it does not bring the whole service into apps that only use `NatTable`.
 */
export const NAT_TABLE_HEADER_SCROLLER = new InjectionToken<NatTableHeaderScroller>('NAT_TABLE_HEADER_SCROLLER');
