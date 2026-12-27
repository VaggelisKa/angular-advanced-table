import { ToolbarWidgetGroup } from '@angular/aria/toolbar';
import { Component, input } from '@angular/core';

import type { NatToolbarItemPosition } from '../../common/toolbar.type';

/**
 * Groups related toolbar items with `role="group"` and an accessible name.
 *
 * `natToolbarGroup="start" | "center" | "end"` (default start) picks the toolbar slot; it must be a
 * static attribute. The `natToolbarItemPosition` of the items inside is ignored.
 *
 * Left/Right and Home/End traverse all toolbar items; Up/Down cycle within this group. `disabled`
 * soft-disables every item in the group.
 *
 * @example
 * ```html
 * <div natToolbarGroup="end" accessibleName="View density">
 *   <button natToolbarItem>Compact</button>
 *   <button natToolbarItem>Comfortable</button>
 * </div>
 * ```
 */
@Component({
  selector: 'div[natToolbarGroup], section[natToolbarGroup]',
  template: `<ng-content />`,
  styleUrl: './toolbar-group.css',
  hostDirectives: [{ directive: ToolbarWidgetGroup, inputs: ['disabled'] }],
  host: {
    role: 'group',
    '[attr.aria-label]': 'accessibleName() ?? null'
  }
})
export class NatToolbarGroup {
  public readonly natToolbarGroup = input<NatToolbarItemPosition>('start');
  public readonly accessibleName = input<string>();
}
