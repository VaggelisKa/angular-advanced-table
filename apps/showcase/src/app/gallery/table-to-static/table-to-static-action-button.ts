import { Component, input, output } from '@angular/core';

/** Deliberately not an `ngGridCellWidget`: a native button renders in both the grid and the static table. */
@Component({
  selector: 'app-table-to-static-action-button',
  template: `
    <button
      [attr.aria-label]="'View order ' + orderId()"
      class="sc-action-button"
      data-testid="view-order"
      type="button"
      (click)="viewOrder.emit(orderId())">
      View
    </button>
  `,
  styles: `
    .sc-action-button {
      padding: 0.25rem 0.625rem;
      font: inherit;
      font-size: 0.8125rem;
      color: var(--sc-text);
      cursor: pointer;
      background: var(--sc-surface);
      border: 1px solid var(--sc-border);
      border-radius: 6px;
    }

    .sc-action-button:hover {
      background: var(--sc-surface-hover);
    }

    .sc-action-button:focus-visible {
      outline: 2px solid var(--sc-accent);
      outline-offset: 1px;
    }
  `
})
export class TableToStaticActionButton {
  public readonly orderId = input.required<string>();
  public readonly viewOrder = output<string>();
}
