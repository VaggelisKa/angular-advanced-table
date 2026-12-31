import { DestroyRef, inject } from '@angular/core';

import type { RowData } from '@tanstack/angular-table';

import type { NatTableUiController } from '../common/ui-controller.type';
import { NatTableService } from './table.service';

/** A renderer cannot work without the service, so this throws in every mode, not only dev mode. */
export const injectNatTableService = <TData extends RowData>(selector: string): NatTableService<TData> => {
  const service = inject<NatTableService<TData>>(NatTableService, { optional: true });

  if (service === null) {
    throw new Error(
      `[ng-advanced-table] <${selector}> could not find a NatTableService. Wrap it in <nat-table-surface> ` +
        `(ng-advanced-table/components), or add providers: [NatTableService] to a host component or directive.`
    );
  }

  return service;
};

/** Until the renderer is destroyed. Call it in the injection context. */
export const connectController = <TData extends RowData>(
  service: NatTableService<TData>,
  controller: NatTableUiController<TData>
): void => {
  service.setController(controller);
  inject(DestroyRef).onDestroy(() => service.clearController(controller));
};
