import { inject, signal } from '@angular/core';

import { isNatTableDelegatedCellControl } from '../cell-interaction/utils/cell-interaction.util';
import type { NatTableColumnWindowHost, NatTableRowWindowHost } from '../common/row-window-host.type';
import { NatTableState } from '../domain-logic/table.state';

/** The state leaves the lookup of controls to the grid, so that an app with only a `NatTable` does not download it. */
export const createRowWindowHost = (): NatTableColumnWindowHost & NatTableRowWindowHost =>
  Object.assign(inject(NatTableState), {
    isDelegatedCellControl: isNatTableDelegatedCellControl,
    columnWindow: signal(<TField>(fields: TField[]) => fields)
  });
