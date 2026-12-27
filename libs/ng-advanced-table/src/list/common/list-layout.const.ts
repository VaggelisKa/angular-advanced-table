import type { NatListItemLayout } from './list-layout.type';

export const NAT_LIST_ITEM_LAYOUT = {
  grid: 'grid',
  flow: 'flow'
} as const satisfies Record<NatListItemLayout, NatListItemLayout>;
