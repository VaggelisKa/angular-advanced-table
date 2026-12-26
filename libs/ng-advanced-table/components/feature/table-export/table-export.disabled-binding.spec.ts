import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';

import { NatGrid } from 'ng-advanced-table';

import { NatTableSurface } from '../table-surface/table-surface';
import { NatTableExport } from './table-export.directive';
import { EXPORT_COLUMNS, EXPORT_ROWS, exportButton } from './test-helpers/table-export-setup.helper';

@Component({
  imports: [NatGrid, NatTableExport, NatTableSurface],
  selector: 'nat-export-bound-disabled-host',
  host: { 'data-export-spec-host': 'bound-disabled' },
  template: `
    <nat-table-surface>
      <button [disabled]="disabled()" [exportHandler]="exportHandler" data-testid="export-button" natTableExport type="button">
        Export
      </button>

      <nat-grid [columns]="columns" [data]="rows" accessibleName="Orders" />
    </nat-table-surface>
  `
})
class BoundDisabledExportHost {
  public readonly tableExport = viewChild.required<NatTableExport>(NatTableExport);
  public readonly disabled = signal(false);
  public resolveExport: (() => void) | undefined;
  public rejectExport: ((reason: Error) => void) | undefined;
  public exportCount = 0;
  protected readonly rows = EXPORT_ROWS;
  protected readonly columns = EXPORT_COLUMNS;
  protected readonly exportHandler = async (): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      this.exportCount++;
      this.resolveExport = resolve;
      this.rejectExport = reject;
    });
}

describe('FEATURE: NatTableExport on a button with a disabled binding', () => {
  describe('GIVEN: an export button whose disabled state the app binds', () => {
    let fixture: ComponentFixture<BoundDisabledExportHost>;
    let button: HTMLButtonElement;

    const startExport = async (disabled: boolean): Promise<void> => {
      fixture.componentInstance.disabled.set(disabled);
      await fixture.whenStable();
      void fixture.componentInstance.tableExport().trigger();
    };

    const finishExport = async (): Promise<void> => {
      fixture.componentInstance.resolveExport?.();
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
      await fixture.whenStable();
    };

    beforeEach(async () => {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      fixture = TestBed.createComponent(BoundDisabledExportHost);
      await fixture.whenStable();
      button = exportButton() as HTMLButtonElement;
    });

    describe('WHEN: the app disables it during an export', () => {
      it('THEN: it stays disabled after the export', async () => {
        await startExport(false);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        await finishExport();

        expect(button.disabled).toBe(true);
      });
    });

    describe('WHEN: the app enables it during an export', () => {
      it('THEN: it stays enabled after the export', async () => {
        await startExport(true);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        await finishExport();

        expect(button.disabled).toBe(false);
      });
    });

    describe('WHEN: the app enables it during an export and the user clicks it', () => {
      it('THEN: no second export starts', async () => {
        await startExport(true);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        button.click();
        await finishExport();

        expect(fixture.componentInstance.exportCount).toBe(1);
      });
    });

    describe('WHEN: the app disables it during an export that fails', () => {
      it('THEN: it stays disabled after the export', async () => {
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        const exported = fixture.componentInstance.tableExport().trigger();

        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.rejectExport?.(new Error('No connection'));

        await expect(exported).rejects.toThrow('No connection');
        expect(button.disabled).toBe(true);
      });
    });

    describe('WHEN: the app leaves it disabled during an export', () => {
      it('THEN: it is still disabled after the export', async () => {
        await startExport(true);
        await finishExport();

        expect(button.disabled).toBe(true);
      });
    });
  });
});
