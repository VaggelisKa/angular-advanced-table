import { Directive, afterRenderEffect, booleanAttribute, input, output } from '@angular/core';

import type { NatTableRowRenderedEvent } from '../common/row-render.type';

const roundToSingleDecimal = (value: number): number => Number(value.toFixed(1));

@Directive({
  selector: 'tr[natTableRowRenderEmitter]'
})
export class NatTableRowRenderEmitter {
  public readonly rowId = input.required<string>({
    alias: 'natTableRowRenderEmitter'
  });

  public readonly natTableRowRenderToken = input.required<number>();

  public readonly natTableRowRenderStartedAt = input.required<number>();

  public readonly natTableRowRenderEnabled = input(false, {
    transform: booleanAttribute
  });

  public readonly natTableRowRendered = output<NatTableRowRenderedEvent>();

  private lastEmissionKey = '';

  public constructor() {
    afterRenderEffect({
      read: () => {
        if (!this.natTableRowRenderEnabled()) return;

        const rowId = this.rowId();
        const renderToken = this.natTableRowRenderToken();
        const renderStartedAt = this.natTableRowRenderStartedAt();

        if (renderToken <= 0 || renderStartedAt <= 0) return;

        const emissionKey = `${renderToken}:${rowId}`;

        if (this.lastEmissionKey === emissionKey) return;
        this.lastEmissionKey = emissionKey;
        this.natTableRowRendered.emit({
          rowId,
          renderToken,
          durationMs: roundToSingleDecimal(Math.max(performance.now() - renderStartedAt, 0.1))
        });
      }
    });
  }
}
