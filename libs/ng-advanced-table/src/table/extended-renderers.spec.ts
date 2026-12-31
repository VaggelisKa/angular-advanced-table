import { Component, inputBinding, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { NatTableClosedPopupExit } from '../cell-interaction/closed-popup-exit.service';
import { NatTableMousePress } from '../cell-interaction/mouse-press.service';
import { NatTableCellControlManager } from '../cell-interaction/table-cell-control-manager.service';
import { NAT_TABLE_ROW_WINDOW_HOST } from '../common/row-window-host.type';
import { NatTableA11yService } from '../domain-logic/table-a11y.service';
import { NatTableCellErrors } from '../domain-logic/table-cell-errors.service';
import { NatTableHeaderMeasurementService } from '../domain-logic/table-header-measurement.service';
import { NatTableRowRenderStrategyRegistry } from '../domain-logic/table-row-render-strategy.service';
import { NatTableService } from '../domain-logic/table.service';
import { NatTableState } from '../domain-logic/table.state';
import { NatList } from '../list/list';
import { NatTableReorderService } from '../reorder/table-reorder.service';
import { NatTableResizeService } from '../resize/table-resize.service';
import { NatTable } from '../static-table/static-table';
import { buildRows, columns } from '../test-helpers/table-data.helper';
import type { Row } from '../test-helpers/table-data.helper';
import { createRowWindowHost } from './grid-row-window-host';
import { NatGrid } from './table';

const ownTemplates = (): ReadonlyMap<string, never> => new Map([['own', undefined as never]]);

@Component({
  selector: 'test-extended-grid',
  template: '',
  providers: [
    NatTableRowRenderStrategyRegistry,
    NatTableState,
    { provide: NAT_TABLE_ROW_WINDOW_HOST, useFactory: createRowWindowHost },
    NatTableA11yService,
    NatTableCellErrors,
    NatTableResizeService,
    NatTableReorderService,
    NatTableHeaderMeasurementService,
    NatTableCellControlManager,
    NatTableClosedPopupExit,
    NatTableMousePress
  ]
})
class ExtendedGrid extends NatGrid<Row> {
  protected override readonly cellTemplates = signal(ownTemplates());
}

@Component({
  selector: 'test-extended-table',
  template: '',
  providers: [NatTableState, NatTableA11yService, NatTableCellErrors]
})
class ExtendedTable extends NatTable<Row> {
  protected override readonly cellTemplates = signal(ownTemplates());
}

@Component({
  selector: 'test-extended-list',
  template: '',
  providers: [NatTableState, NatTableA11yService, NatTableCellControlManager, NatTableClosedPopupExit, NatTableMousePress]
})
class ExtendedList extends NatList<Row> {
  protected override readonly cellTemplates = signal(ownTemplates());
}

describe('FEATURE: classes that extend a renderer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe.each([ExtendedGrid, ExtendedTable, ExtendedList])('GIVEN: %o', (renderer) => {
    describe('WHEN: it brings its own cell templates', () => {
      it('THEN: the check for unknown column ids looks at those', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), NatTableService] });

        const fixture = TestBed.createComponent<unknown>(renderer, {
          bindings: [
            inputBinding('columns', () => columns),
            inputBinding('data', () => buildRows(1)),
            inputBinding('accessibleName', () => 'Services')
          ]
        });

        await fixture.whenStable();

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('natTableCell="own" matches no column id'));
      });
    });
  });
});
